import { createHash } from "node:crypto";
import { cityGuidePrompt, parseCityGuideDate } from "@/lib/cityGuide.server";
import { clientNetwork } from "@/lib/auth/lifecycle/clientNetwork";
import {
  resolveWalkGuideContext,
  toWalkGuidePromptContext,
} from "@/lib/walk/guideContext";
import Groq from "groq-sdk";
import { NextResponse } from "next/server";

import {
  getPublicCitySnapshot,
  isFreePlace,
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
import {
  aiGuideGlobalDailyRateLimit,
  aiGuideIpDailyRateLimit,
  aiGuideRateLimit,
  partnerGuideIpDailyRateLimit,
  partnerGuideRateLimit,
} from "@/lib/rateLimit";
import { enforceGuideDailyAllowance } from "@/lib/guideAllowance.server";
import { InvalidTourContextError, resolveTourContext } from "@/lib/tourContext.server";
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
/** Far above a real request (question, six history turns, tour and walk context). */
const MAX_REQUEST_BODY_CHARS = 65_536;
const MAX_HISTORY_TEXT_LENGTH = 2_000;

const ATTRIBUTION_RETRY_INSTRUCTION = `
ATTRIBUTION CORRECTION:

- The previous response could not be accepted because it did not satisfy the structured grounding contract.

- If groundingStatus is "grounded", usedChunkIds must contain at least one exact CHUNK ID from VERIFIED RETRIEVED KNOWLEDGE that supports the answer.

- If no retrieved chunk supports the answer, set groundingStatus to "insufficient_evidence", use an empty usedChunkIds array, and do not make the unsupported factual claim.
`.trim();

export async function POST(request: Request) {
  let releaseAllowance: (() => Promise<void>) | undefined;
  try {
    let body: GuideRequest;
    const declaredLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BODY_CHARS) {
      return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    }
    try {
      const rawBody = await request.text();
      if (rawBody.length > MAX_REQUEST_BODY_CHARS) {
        return NextResponse.json({ error: "Request is too large." }, { status: 413 });
      }
      body = JSON.parse(rawBody) as GuideRequest;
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
    const cityContext = cityScope ? await cityGuidePrompt({
      snapshot, question, previousQuestion: history.findLast(message => message.role === "user")?.text,
      previousAnswer: history.at(-1)?.role === "assistant" ? history.at(-1)?.text : undefined,
      locale, provider, at: asOf ?? new Date(), requestedDate,
    }) : undefined;
    const placeContext = place && placeContent ? { slug: place.slug, name: placeContent.content.name } : undefined;
    const currentTrustedChunks = placeContext ? await provider.listVerifiedChunks({
      citySlug, placeSlug, locale: GUIDE_KNOWLEDGE_SOURCE_LOCALE,
    }) : [];
    if (!cityContext && currentTrustedChunks.length === 0) {
      return NextResponse.json({ error: "AI Guide is unavailable for this place." }, { status: 404 });
    }

    const tourContext = placeContext ? resolveTourContext({
      input: body.tourContext, locale, expectedCurrentStop: placeSlug, snapshot,
    }) : null;
    const knowledge = cityContext?.knowledge ?? await retrieveGuideKnowledge({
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

    // Without a platform address, callers share one limit rather than none.
    const ip = clientNetwork(request.headers) ?? "unknown";
    const partnerFree = place !== undefined && isFreePlace(snapshot, place.slug);
    const rateLimit = await (partnerFree ? partnerGuideRateLimit : aiGuideRateLimit).limit(ip);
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
    const allowance = await enforceGuideDailyAllowance({
      request,
      citySlug,
      visitorId: body.visitorId,
      fallbackIdentity: ip,
      ...(partnerFree ? { partnerFree } : {}),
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

    releaseAllowance = allowance.release;
    if (allowance.tier === "free") {
      // A new visitor ID restarts the per-visitor allowance, so also cap the
      // network address and the whole service per day.
      const ipDaily = await (partnerFree ? partnerGuideIpDailyRateLimit : aiGuideIpDailyRateLimit).limit(ip);
      const globalDaily = ipDaily.success ? await aiGuideGlobalDailyRateLimit.limit() : undefined;
      const exceeded = !ipDaily.success ? ipDaily : globalDaily && !globalDaily.success ? globalDaily : undefined;
      if (exceeded) {
        await releaseAllowance?.();
        releaseAllowance = undefined;
        return NextResponse.json(
          {
            error: "AI Guide is busy right now. Please try again later.",
            code: "guide_abuse_rate_limited",
          },
          {
            status: 429,
            headers: {
              "X-RateLimit-Limit": exceeded.limit.toString(),
              "X-RateLimit-Remaining": exceeded.remaining.toString(),
              "X-RateLimit-Reset": exceeded.reset.toString(),
            },
          },
        );
      }
    }
    const walkContext = placeContext ? resolveWalkGuideContext(body.walkContext, snapshot.places, placeSlug) : null;
    // Keep one navigation source: a resolved published tour retains precedence.
    const walkPromptContext = !tourContext && walkContext
      ? toWalkGuidePromptContext(walkContext)
      : undefined;
    const systemPrompt = cityContext?.systemPrompt ?? buildGuideSystemPrompt({
      citySlug,
      cityName: cityContent.content.name,
      currentPlace: placeContext!,
      locale,
      tourContext,
      walkContext: walkPromptContext,
      knowledge,
    });
    const currentTurnQuestion = placeContext ? [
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
    ].join("\n") : question;
    if (cityContext && !cityContext.answer) {
      return NextResponse.json({ answer: getTranslations(locale).ai.insufficientEvidence, sources: [] },
        { headers: { "Cache-Control": "private, no-store" } });
    }
    const groq = new Groq({ apiKey, timeout: 12_000, maxRetries: 0 });
    let guideAnswer: ReturnType<typeof parseGuideStructuredAnswer> | undefined;

    for (let attempt = 0; attempt < (cityContext ? 1 : MAX_COMPLETION_ATTEMPTS); attempt += 1) {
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
          ...(cityContext ? [] : history).map((message) => ({
            role: message.role,
            content: message.text,
          })),
          { role: "user", content: cityContext ? cityContext.heading : currentTurnQuestion },
        ],
      });
      const rawAnswer = completion.choices[0]?.message?.content?.trim();
      const parsedAnswer = rawAnswer
        ? parseGuideStructuredAnswer(rawAnswer, knowledge)
        : null;

      if (cityContext?.answer) {
        const [heading, ...lines] = cityContext.answer.split("\n");
        guideAnswer = {
          answer: [parsedAnswer?.answer === heading ? parsedAnswer.answer : heading, ...lines].join("\n"),
          groundingStatus: "grounded",
          usedChunkIds: knowledge.map(item => item.retrieved.chunk.id),
        };
        break;
      }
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

    const acceptedAnswer = guideAnswer;
    // "No evidence" is always the fixed translated text, never model-written
    // prose, so a forged history cannot steer the model into free chat here.
    const answer = acceptedAnswer && acceptedAnswer.groundingStatus !== "insufficient_evidence"
      ? acceptedAnswer.answer
      : getTranslations(locale).ai.insufficientEvidence;
    const usedChunkIds = acceptedAnswer?.usedChunkIds ?? [];

    const payload = {
      answer,
      sources: buildGuideSourceMetadata(knowledge, usedChunkIds),
      ...(acceptedAnswer ? { allowance: toPublicGuideAllowance(allowance) } : {}),
    };
    if (acceptedAnswer) {
      await allowance.complete?.(payload);
      releaseAllowance = undefined;
    }
    return NextResponse.json(payload, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error: unknown) {
    // The only request rejection thrown inside the try block: the traveler's
    // tour context does not match published content.
    if (error instanceof InvalidTourContextError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const failure = classifyGuideFailure(error);
    emitOperationalFailure({
      category: "ai",
      code: failure.code,
      severity: failure.severity,
      retryable: failure.retryable,
      httpStatus: failure.upstreamStatus,
    });

    // Never forward provider or exception text to the client: it can name the
    // provider, the model, the key state or quota details.
    return NextResponse.json(
      { error: "AI Guide is temporarily unavailable." },
      { status: failure.responseStatus },
    );
  } finally {
    if (releaseAllowance) {
      try {
        await releaseAllowance();
      } catch {
        emitOperationalFailure({
          category: "ai",
          code: "AI_GUIDE_ALLOWANCE_RELEASE_FAILED",
          severity: "error",
          retryable: false,
          httpStatus: 500,
        });
      }
    }
  }
}

// Request rejections return (or throw InvalidTourContextError) before the
// provider call, so any other error carrying a 4xx status comes from the AI
// provider. The client gets a gateway failure, never the provider's own
// 401/403/429: those describe the server's credentials or quota, not the
// traveler's request.
function classifyGuideFailure(error: unknown): Readonly<{
  code: "AI_PROVIDER_AUTH_FAILED" | "AI_PROVIDER_RATE_LIMITED" | "AI_GUIDE_REQUEST_FAILED";
  severity: "critical" | "warning" | "error";
  retryable: boolean;
  upstreamStatus: number;
  responseStatus: number;
}> {
  const raw = typeof error === "object" && error !== null && "status" in error
    ? (error as { status?: unknown }).status
    : undefined;
  const status = typeof raw === "number" && Number.isInteger(raw) && raw >= 400 && raw <= 599
    ? raw
    : 500;

  if (status >= 500) {
    return { code: "AI_GUIDE_REQUEST_FAILED", severity: "error", retryable: true, upstreamStatus: status, responseStatus: status };
  }
  if (status === 401 || status === 403) {
    return { code: "AI_PROVIDER_AUTH_FAILED", severity: "critical", retryable: false, upstreamStatus: status, responseStatus: 502 };
  }
  if (status === 429) {
    return { code: "AI_PROVIDER_RATE_LIMITED", severity: "warning", retryable: true, upstreamStatus: status, responseStatus: 502 };
  }
  return { code: "AI_GUIDE_REQUEST_FAILED", severity: "error", retryable: false, upstreamStatus: status, responseStatus: 502 };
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
