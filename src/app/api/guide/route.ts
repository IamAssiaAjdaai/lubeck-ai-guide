import { createHash } from "node:crypto";
import { cityGuideAnswer, parseCityGuideDate } from "@/lib/cityGuide.server";
import { isDeployedEdge, resolveClientIpBucket } from "@/lib/clientIp.server";
import {
  resolveWalkGuideContext,
  toWalkGuidePromptContext,
} from "@/lib/walk/guideContext";
import Groq from "groq-sdk";
import { NextResponse } from "next/server";

import {
  getPublicCitySnapshot,
  resolvePublicLocalization,
} from "@/lib/content/publicRepository.server";
import { getContentSource } from "@/lib/content/source";
import {
  buildGuideSourceMetadata,
  GUIDE_KNOWLEDGE_SOURCE_LOCALE,
  GUIDE_RESPONSE_FORMAT,
  parseGuideStructuredAnswer,
  retrieveGuideKnowledge,
} from "@/lib/guideKnowledge.server";
import { buildGuideSystemPrompt } from "@/lib/guidePrompt.server";
import { hasUnsupportedYear } from "@/lib/guideGroundingGuard.server";
import { getTranslations, isLocale } from "@/lib/i18n";
import { aiGuideRateLimit } from "@/lib/rateLimit";
import { enforceGuideDailyAllowance } from "@/lib/guideAllowance.server";
import { resolveTourContext } from "@/lib/tourContext.server";
import { getVerifiedKnowledgeProvider } from "@/lib/verifiedKnowledge.server";
import { emitOperationalFailure } from "@/lib/operations/operationalEvent";

type GuideMessage = Readonly<{
  role: "user" | "assistant";
  text: string;
}>;

type GuideRequest = Readonly<{
  citySlug?: unknown;
  scope?: unknown;
  date?: unknown;
  requestId?: unknown;
  placeSlug?: unknown;
  question?: unknown;
  locale?: unknown;
  history?: unknown;
  tourContext?: unknown;
  walkContext?: unknown;
  visitorId?: unknown;
}>;

const MAX_COMPLETION_ATTEMPTS = 2;
const MAX_QUESTION_LENGTH = 500;
const MAX_HISTORY_TEXT_LENGTH = 2_000;

const ATTRIBUTION_RETRY_INSTRUCTION = `
ATTRIBUTION CORRECTION:

- The previous response could not be accepted because it did not satisfy the structured grounding contract.

- If groundingStatus is "grounded", usedChunkIds must contain at least one exact CHUNK ID from VERIFIED RETRIEVED KNOWLEDGE that supports the answer.

- If no retrieved chunk supports the answer, set groundingStatus to "insufficient_evidence", use an empty usedChunkIds array, and do not make the unsupported factual claim.
`.trim();

type AllowanceSettlement = "complete" | "consume" | "release";

/**
 * Provider failures that are not the traveler's fault are refunded: no HTTP
 * response (timeout or connection error), provider 5xx, and provider 429
 * (our own provider quota or rate limit). Other provider 4xx responses consume.
 */
function classifyProviderFailure(error: unknown): Readonly<{ refundable: boolean; quota: boolean }> {
  const status = typeof error === "object" && error !== null && "status" in error &&
    typeof (error as { status?: unknown }).status === "number"
    ? (error as { status: number }).status
    : undefined;
  if (status === undefined) return { refundable: true, quota: false };
  if (status === 429) return { refundable: true, quota: true };
  return { refundable: status >= 500, quota: false };
}

export async function POST(request: Request) {
  let reservation: Readonly<{
    release?: () => Promise<void>;
    consume?: () => Promise<void>;
  }> | undefined;
  let settlement: AllowanceSettlement = "release";
  let phase: "before-provider" | "provider" | "after-provider" = "before-provider";
  try {
    let body: GuideRequest;
    try {
      body = await request.json() as GuideRequest;
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const question = typeof body.question === "string"
      ? body.question.trim()
      : "";
    const citySlug = typeof body.citySlug === "string"
      ? body.citySlug.trim()
      : "";
    const placeSlug = typeof body.placeSlug === "string"
      ? body.placeSlug.trim()
      : "";

    if (!question || question.length > MAX_QUESTION_LENGTH) {
      return NextResponse.json({ error: "Question is required." }, { status: 400 });
    }
    const cityScope = body.scope === "city";
    const requestedDate = typeof body.date === "string" ? body.date : undefined;
    const asOf = requestedDate ? parseCityGuideDate(requestedDate) : undefined;
    if ((body.scope !== undefined && !cityScope) || (cityScope && placeSlug) ||
        (body.date !== undefined && (!cityScope || !asOf))) {
      return NextResponse.json({ error: "Invalid guide scope or date." }, { status: 400 });
    }
    if (!citySlug || (!cityScope && !placeSlug)) {
      return NextResponse.json({ error: "City and place are required." }, { status: 400 });
    }
    if (!isLocale(body.locale)) {
      return NextResponse.json({ error: "Invalid language." }, { status: 400 });
    }

    const requestId = body.requestId;
    if (requestId !== undefined && (typeof requestId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId))) {
      return NextResponse.json({ error: "Invalid guide request ID." }, { status: 400 });
    }
    const locale = body.locale;

    // Abuse limiting runs before any content, knowledge or source lookup.
    const client = resolveClientIpBucket(request);
    if (client.source === "missing" && isDeployedEdge()) {
      emitOperationalFailure({
        category: "ai",
        code: "AI_GUIDE_CLIENT_IP_MISSING",
        severity: "warning",
        retryable: false,
      });
    }
    const rateLimit = await aiGuideRateLimit.limit(client.bucket);
    if (!rateLimit.success) {
      return NextResponse.json(
        {
          error: "Too many AI questions. Please try again later.",
          code: "guide_abuse_rate_limited",
        },
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": rateLimit.limit.toString(),
            "X-RateLimit-Remaining": rateLimit.remaining.toString(),
            "X-RateLimit-Reset": rateLimit.reset.toString(),
          },
        },
      );
    }

    const contentSource = getContentSource();
    let snapshot;
    try {
      snapshot = await getPublicCitySnapshot(citySlug, contentSource, asOf);
    } catch {
      return NextResponse.json({ error: "Place not found." }, { status: 404 });
    }

    if (snapshot.city.slug !== citySlug) {
      return NextResponse.json({ error: "Place not found." }, { status: 404 });
    }

    const place = snapshot.places.find((candidate) => candidate.slug === placeSlug);
    const placeContent = place
      ? resolvePublicLocalization(place.content, locale)
      : undefined;
    const cityContent = resolvePublicLocalization(snapshot.city.content, locale);
    if (!cityContent || (!cityScope && (!place || !placeContent))) {
      return NextResponse.json({ error: "Place not found." }, { status: 404 });
    }

    const provider = getVerifiedKnowledgeProvider(contentSource);
    const history = parseGuideHistory(body.history);

    // City Chat is rendered on the server from verified knowledge: no language
    // model call and no AI allowance.
    if (cityScope) {
      const city = await cityGuideAnswer({
        snapshot, question, previousQuestion: history.findLast(message => message.role === "user")?.text,
        previousAnswer: history.at(-1)?.role === "assistant" ? history.at(-1)?.text : undefined,
        locale, provider, at: asOf ?? new Date(), requestedDate,
      });
      return NextResponse.json(
        city.answer
          ? {
            answer: city.answer,
            sources: buildGuideSourceMetadata(city.knowledge, city.knowledge.map(item => item.retrieved.chunk.id)),
          }
          : { answer: getTranslations(locale).ai.insufficientEvidence, sources: [] },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const placeContext = { slug: place!.slug, name: placeContent!.content.name };
    const currentTrustedChunks = await provider.listVerifiedChunks({
      citySlug, placeSlug, locale: GUIDE_KNOWLEDGE_SOURCE_LOCALE,
    });
    if (currentTrustedChunks.length === 0) {
      return NextResponse.json({ error: "AI Guide is unavailable for this place." }, { status: 404 });
    }

    const tourContext = resolveTourContext({
      input: body.tourContext, locale, expectedCurrentStop: placeSlug, snapshot,
    });
    const knowledge = await retrieveGuideKnowledge({
      citySlug, currentPlaceSlug: placeSlug, visitedPlaceSlugs: tourContext?.visitedStops.map(stop => stop.slug) ?? [],
      question, provider, currentTrustedChunks,
    });

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      emitOperationalFailure({
        category: "ai",
        code: "AI_PROVIDER_NOT_CONFIGURED",
        severity: "error",
        retryable: false,
        httpStatus: 500,
      });
      return NextResponse.json(
        { error: "AI service is not configured." },
        { status: 500 },
      );
    }

    const allowance = await enforceGuideDailyAllowance({
      request,
      citySlug,
      visitorId: body.visitorId,
      fallbackIdentity: client.bucket,
      ...(requestId ? { requestKey: {
        id: requestId.toLowerCase(),
        digest: createHash("sha256").update(JSON.stringify([
          citySlug, placeSlug, locale, question, requestedDate, history, body.tourContext, body.walkContext,
        ])).digest("hex"),
      } } : {}),
    });
    if (allowance.replay) {
      return NextResponse.json({ ...allowance.replay, allowance: toPublicGuideAllowance(allowance) }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (allowance.duplicate) {
      return NextResponse.json({ error: "Guide request is already in progress or its ID was reused.", code: `guide_request_${allowance.duplicate}` },
        { status: 409, headers: { "Cache-Control": "private, no-store" } });
    }
    if (!allowance.success) {
      return NextResponse.json(
        {
          error: "Daily AI Guide allowance reached. Please try again later.",
          code: "guide_daily_allowance_reached",
          allowance: toPublicGuideAllowance(allowance),
        },
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": allowance.limit.toString(),
            "X-RateLimit-Remaining": allowance.remaining.toString(),
            "X-RateLimit-Reset": allowance.reset.toString(),
          },
        },
      );
    }

    // From here the slot is reserved: errors before the provider call refund it.
    reservation = allowance;
    const walkContext = resolveWalkGuideContext(body.walkContext, snapshot.places, placeSlug);
    // Keep one navigation source: a resolved published tour retains precedence.
    const walkPromptContext = !tourContext && walkContext
      ? toWalkGuidePromptContext(walkContext)
      : undefined;
    const systemPrompt = buildGuideSystemPrompt({
      citySlug,
      cityName: cityContent.content.name,
      currentPlace: placeContext,
      locale,
      tourContext,
      walkContext: walkPromptContext,
      knowledge,
    });
    const currentTurnQuestion = [
      "CURRENT STOP:",
      placeContext.name,
      "",
      "REFERENCE RULE:",
      "Unless the tourist explicitly names another place,",
      'references such as "this place", "it", "here",',
      '"this building", "this church", or "this gate"',
      "in the CURRENT QUESTION refer to CURRENT STOP.",
      "",
      ...(walkPromptContext ? [
        "TRAVELER NAVIGATION METADATA (self-reported, privacy-minimized, not verified factual evidence):",
        JSON.stringify(walkPromptContext),
        "Precise start/finish coordinates and deadline timestamps are intentionally withheld from the language model. Use only for conversational context. Never claim a route change was performed. Direct changes to the trip controls, which require confirmation. Do not invent places, coordinates, routes, or precise time savings. Verified knowledge remains the only factual evidence.",
        "",
      ] : []),
      "CURRENT QUESTION:",
      question,
    ].join("\n");
    const groq = new Groq({ apiKey, timeout: 12_000, maxRetries: 0 });
    let guideAnswer: ReturnType<typeof parseGuideStructuredAnswer> | undefined;

    for (let attempt = 0; attempt < MAX_COMPLETION_ATTEMPTS; attempt += 1) {
      phase = "provider";
      const completion = await groq.chat.completions.create({
        model: "openai/gpt-oss-20b",
        temperature: 0.2,
        reasoning_effort: "low",
        include_reasoning: false,
        max_completion_tokens: 1024,
        response_format: GUIDE_RESPONSE_FORMAT,
        messages: [
          {
            role: "system",
            content: attempt === 0
              ? systemPrompt
              : `${systemPrompt}\n\n${ATTRIBUTION_RETRY_INSTRUCTION}`,
          },
          ...history.map((message) => ({
            role: message.role,
            content: message.text,
          })),
          { role: "user", content: currentTurnQuestion },
        ],
      });
      phase = "after-provider";
      const rawAnswer = completion.choices[0]?.message?.content?.trim();
      const parsedAnswer = rawAnswer
        ? parseGuideStructuredAnswer(rawAnswer, knowledge)
        : null;

      if (
        parsedAnswer &&
        (
          parsedAnswer.groundingStatus === "insufficient_evidence" ||
          (parsedAnswer.usedChunkIds.length > 0 && !hasUnsupportedYear(parsedAnswer, knowledge))
        )
      ) {
        guideAnswer = parsedAnswer;
        break;
      }
    }

    // The provider answered: grounded and insufficient-evidence results both
    // consume the allowance and are stored for same-request replay.
    const answer = guideAnswer?.answer ?? getTranslations(locale).ai.insufficientEvidence;
    const usedChunkIds = guideAnswer?.usedChunkIds ?? [];
    const payload = {
      answer,
      sources: buildGuideSourceMetadata(knowledge, usedChunkIds),
      allowance: toPublicGuideAllowance(allowance),
    };
    settlement = "complete";
    await allowance.complete?.(payload);
    reservation = undefined;
    return NextResponse.json(payload, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error: unknown) {
    if (phase === "provider") {
      const failure = classifyProviderFailure(error);
      settlement = failure.refundable ? "release" : "consume";
      if (failure.quota) {
        emitOperationalFailure({
          category: "ai",
          code: "AI_PROVIDER_QUOTA_EXHAUSTED",
          severity: "critical",
          retryable: true,
          httpStatus: 429,
        });
      }
    } else {
      // Before the provider call nothing was spent: refund. After a provider
      // answer (including a failed completion store) the slot stays consumed.
      settlement = phase === "before-provider" ? "release" : "consume";
    }
    const status = phase !== "before-provider" ? 503 :
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof (error as { status?: unknown }).status === "number"
        ? (error as { status: number }).status
        : 500;
    if (status >= 500) {
      emitOperationalFailure({
        category: "ai",
        code: "AI_GUIDE_REQUEST_FAILED",
        severity: "error",
        retryable: true,
        httpStatus: status,
      });
    }
    const message = status < 500 && error instanceof Error
      ? error.message
      : "AI Guide is temporarily unavailable.";

    return NextResponse.json({ error: message }, { status });
  } finally {
    if (reservation) {
      const settle = settlement === "release" ? reservation.release : reservation.consume;
      try {
        await settle?.();
      } catch {
        emitOperationalFailure({
          category: "ai",
          code: settlement === "release" ? "AI_GUIDE_ALLOWANCE_RELEASE_FAILED" : "AI_GUIDE_ALLOWANCE_CONSUME_FAILED",
          severity: "error",
          retryable: false,
          httpStatus: 500,
        });
      }
    }
  }
}

function toPublicGuideAllowance(
  allowance: Readonly<{
    tier: "free" | "premium";
    limit: number;
    remaining: number;
    reset: number;
  }>,
) {
  return {
    kind: "daily_guide" as const,
    tier: allowance.tier,
    limit: allowance.limit,
    remaining: Math.max(0, allowance.remaining),
    resetAt: allowance.reset,
  };
}

function parseGuideHistory(value: unknown): readonly GuideMessage[] {
  if (!Array.isArray(value)) return [];

  return value.slice(-6).flatMap((item): GuideMessage[] => {
    if (
      typeof item !== "object" ||
      item === null ||
      !("role" in item) ||
      (item.role !== "user" && item.role !== "assistant") ||
      !("text" in item) ||
      typeof item.text !== "string"
    ) {
      return [];
    }

    const text = item.text.trim().slice(0, MAX_HISTORY_TEXT_LENGTH);
    return text ? [{ role: item.role, text }] : [];
  });
}
