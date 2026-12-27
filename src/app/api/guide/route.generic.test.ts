import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  getPublicCitySnapshot: vi.fn(),
  listVerifiedChunks: vi.fn(),
  rateLimit: vi.fn(),
  partnerRateLimit: vi.fn(),
}));

vi.mock("groq-sdk", () => ({
  default: class MockGroq {
    chat = { completions: { create: mocks.createCompletion } };
  },
}));
vi.mock("@/lib/rateLimit", () => ({
  aiGuideRateLimit: { limit: mocks.rateLimit },
  aiGuideIpDailyRateLimit: { limit: async () => ({ success: true, limit: 1, remaining: 1, reset: 1 }) },
  partnerGuideIpDailyRateLimit: { limit: async () => ({ success: true, limit: 1, remaining: 1, reset: 1 }) },
  aiGuideGlobalDailyRateLimit: { limit: async () => ({ success: true, limit: 1, remaining: 1, reset: 1 }) },
  partnerGuideRateLimit: { limit: mocks.partnerRateLimit },
}));
vi.mock("@/lib/guideAllowance.server", () => ({
  enforceGuideDailyAllowance: vi.fn().mockResolvedValue({
    success: true,
    limit: 3,
    remaining: 2,
    reset: Date.now() + 86_400_000,
    tier: "free",
  }),
}));
vi.mock("@/lib/content/source", () => ({ getContentSource: () => "database" }));
vi.mock("@/lib/content/publicRepository.server", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/content/publicRepository.server")
  >("@/lib/content/publicRepository.server");
  return { ...actual, getPublicCitySnapshot: mocks.getPublicCitySnapshot };
});
vi.mock("@/lib/verifiedKnowledge.server", () => ({
  getVerifiedKnowledgeProvider: () => ({
    listVerifiedChunks: mocks.listVerifiedChunks,
  }),
}));

import { POST } from "@/app/api/guide/route";
import { enforceGuideDailyAllowance } from "@/lib/guideAllowance.server";
import type { KnowledgeChunk } from "@/lib/knowledge";
import { InvalidTourContextError } from "@/lib/tourContext.server";

const chunk: KnowledgeChunk = {
  id: "generic-place-history",
  citySlug: "sample-city",
  placeSlug: "sample-place",
  locale: "en",
  text: "The verified date is 1234.",
  topics: ["history"],
  priority: 1,
  source: {
    label: "Official sample source",
    url: "https://example.com/sample-place",
    type: "official",
    verifiedAt: "2026-09-08",
  },
};

describe("POST /api/guide generic CMS place", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROQ_API_KEY = "test-key";
    mocks.rateLimit.mockResolvedValue({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60_000,
    });
    mocks.getPublicCitySnapshot.mockResolvedValue(publicSnapshot());
    mocks.listVerifiedChunks.mockImplementation(({ citySlug, placeSlug, locale }) =>
      Promise.resolve(
        citySlug === chunk.citySlug &&
        placeSlug === chunk.placeSlug &&
        locale === chunk.locale
          ? [chunk]
          : [],
      )
    );
    mocks.createCompletion.mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            answer: "The verified date is 1234.",
            groundingStatus: "grounded",
            usedChunkIds: [chunk.id, "forged-id"],
          }),
        },
      }],
    });
  });

  it("answers for a published generic place with only server-owned source metadata", async () => {
    const response = await POST(requestFor("sample-city", "sample-place"));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      answer: "The verified date is 1234.",
      sources: [{
        label: "Official sample source",
        url: "https://example.com/sample-place",
        verifiedAt: "2026-09-08",
        citySlug: "sample-city",
        placeSlug: "sample-place",
        chunkIds: ["generic-place-history"],
      }],
      allowance: {
        kind: "daily_guide",
        tier: "free",
        limit: 3,
        remaining: 2,
        resetAt: expect.any(Number),
      },
    });
    expect(mocks.createCompletion.mock.calls[0][0].messages[0].content)
      .toContain("sample-city");
  });

  it("takes partner access from published content, never from the request (#499)", async () => {
    mocks.partnerRateLimit.mockResolvedValue({ success: true, limit: 60, remaining: 59, reset: Date.now() + 60_000 });
    const ask = async (freePlaces: readonly string[]) => {
      mocks.getPublicCitySnapshot.mockResolvedValue({ ...publicSnapshot(), partners: { places: {}, tours: {}, freePlaces } });
      await POST(new Request("http://localhost/api/guide", {
        method: "POST",
        body: JSON.stringify({
          citySlug: "sample-city", placeSlug: "sample-place", locale: "en", question: "When was it built?",
          partnerFree: true, freeAccess: true,
        }),
      }));
      return vi.mocked(enforceGuideDailyAllowance).mock.lastCall?.[0].partnerFree;
    };
    expect(await ask(["sample-place"])).toBe(true);
    // Visitors on one museum network get the larger shared limit.
    expect(mocks.partnerRateLimit).toHaveBeenCalledOnce();
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(await ask([])).toBeUndefined();
    expect(mocks.partnerRateLimit).toHaveBeenCalledOnce();
    expect(mocks.rateLimit).toHaveBeenCalledOnce();
  });

  it.each(["de", "en", "da", "es", "nl", "sv"])("uses a published city catalog and locale %s without requiring a current place", async locale => {
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale, question: "What places do you recommend for a visit?",
        history: [{ role: "user", text: "Tell me about Sample Place." }, { role: "assistant", text: "It is in Sample City." }] }),
    }));
    expect(response.status).toBe(200);
    expect(mocks.listVerifiedChunks).toHaveBeenCalledWith({ citySlug: "sample-city", placeSlugs: ["sample-place"], locale: "en" });
    const [request] = mocks.createCompletion.mock.calls[0];
    expect(request.messages[0].content).not.toContain("It is in Sample City.");
    const body = await response.json();
    expect(body.answer).toContain("Sample Place");
    expect(body.sources).toEqual([expect.objectContaining({ url: chunk.source.url })]);
  });

  it.each([
    ["en", "What should I see first?"],
    ["de", "Was sollte ich in Lübeck zuerst sehen?"],
    ["de", "Empfiehl mir etwas"],
    ["de", "Was schaffe ich in zwei Stunden?"],
    ["en", "What can I do in 2 hours?"],
    ["da", "Hvad skal jeg se først?"],
    ["es", "¿Qué debería ver primero?"],
    ["nl", "Wat moet ik eerst zien?"],
    ["sv", "Vad ska jag se först?"],
    ["ar", "ماذا يجب أن أزور أولا؟"],
  ])("answers the broad suggested question in %s: %s", async (locale, question) => {
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST", body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale, question }),
    }));
    expect(response.status).toBe(200);
    expect((await response.json()).answer).toContain("Sample Place");
  });

  it.each(["Warum", "Are okay?", "Omg"])("still refuses an unrelated message: %s", async question => {
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST", body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale: "en", question }),
    }));
    expect((await response.json()).answer).not.toContain("Sample Place");
  });

  it("rejects generated claims and returns only server-validated recommendations", async () => {
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
    const completion = (answer: string, groundingStatus: string, usedChunkIds: string[]) => ({
      choices: [{ message: { content: JSON.stringify({ answer, groundingStatus, usedChunkIds }) } }],
    });
    mocks.createCompletion.mockResolvedValueOnce(completion("It is 0.1 km away.", "grounded", [chunk.id]));
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale: "en", question: "Would you recommend a visit to Sample Place?" }),
    }));
    const data = await response.json();
    expect(mocks.createCompletion).toHaveBeenCalledTimes(1);
    expect(mocks.createCompletion.mock.calls[0][0].messages[0].content).not.toContain('"coordinates"');
    expect(data.answer).toContain("Sample Place");
    expect(data.answer).not.toContain("0.1 km");
    expect(data.sources).toEqual([expect.objectContaining({ url: chunk.source.url, chunkIds: [chunk.id] })]);
  });

  it("withholds unverified city answer text and leaves quota available", async () => {
    mocks.listVerifiedChunks.mockResolvedValue([]);
    mocks.createCompletion.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify({
        answer: "The museum is 0.1 km away.",
        groundingStatus: "insufficient_evidence",
        usedChunkIds: [],
      }) } }],
    });
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale: "en", question: "How far is the museum?" }),
    }));
    const data = await response.json();
    expect(data.answer).not.toContain("0.1 km");
    expect(data.sources).toEqual([]);
    expect(data.allowance).toBeUndefined();
  });

  it("limits a nearby follow-up to published places mentioned in the previous answer", async () => {
    const snapshot = publicSnapshot();
    const [anchor] = snapshot.places;
    const candidate = (slug: string, name: string, lat: number) => ({
      ...anchor, slug, coordinates: { lat, lng: 2 },
      content: { en: { name, shortDescription: "Public place." } },
    });
    mocks.getPublicCitySnapshot.mockResolvedValue({
      ...snapshot,
      places: [anchor, candidate("mentioned", "River Walk", 1.001), candidate("unmentioned", "Market Square", 1.0001)],
    });
    mocks.listVerifiedChunks.mockResolvedValue([
      chunk,
      { ...chunk, id: "river-walk-source", placeSlug: "mentioned" },
      { ...chunk, id: "market-source", placeSlug: "unmentioned" },
    ]);
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale: "en",
        question: "Which mentioned places are near Sample Place?",
        history: [{ role: "user", text: "What do I visit?" }, { role: "assistant", text: "Sample Place and River Walk." }] }),
    }));
    const data = await response.json();
    expect(data.answer).toContain("River Walk");
    expect(data.answer).not.toContain("Market Square");
    expect(data.sources.map((source: { placeSlug: string }) => source.placeSlug)).toEqual(["mentioned"]);
  });

  it("uses the requested Berlin calendar date and excludes a closure from opening hours", async () => {
    const snapshot = publicSnapshot();
    const event = { ...snapshot.places[0], slug: "example-market", status: "seasonal", season: {
      startDate: "2026-11-23", endDate: "2026-12-30", weeklyHours: { thu: "11:00-20:00" }, closedDates: ["2026-12-24"],
    }};
    mocks.getPublicCitySnapshot.mockResolvedValue({ ...snapshot, city: { ...snapshot.city, timezone: "Europe/Berlin" }, seasonalExperiences: [event] });
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale: "en", date: "2026-12-24", question: "Which Christmas markets are open?" }),
    }));
    expect(response.status).toBe(200);
    expect(mocks.getPublicCitySnapshot).toHaveBeenCalledWith("sample-city", "database", new Date("2026-12-24T12:00:00Z"));
    expect(mocks.createCompletion).not.toHaveBeenCalled();
    expect((await response.json()).sources).toEqual([]);
  });

  it("rejects cross-city and non-public places before knowledge or model access", async () => {
    const crossCity = await POST(requestFor("other-city", "sample-place"));
    expect(crossCity.status).toBe(404);
    expect(mocks.listVerifiedChunks).not.toHaveBeenCalled();
    expect(mocks.createCompletion).not.toHaveBeenCalled();

    mocks.getPublicCitySnapshot.mockResolvedValue(publicSnapshot());
    const draftOnly = await POST(requestFor("sample-city", "draft-place"));
    expect(draftOnly.status).toBe(404);
    expect(mocks.listVerifiedChunks).not.toHaveBeenCalled();
  });

  it("does not enable a place from CMS content or source records without a verified chunk", async () => {
    mocks.listVerifiedChunks.mockResolvedValue([]);
    const response = await POST(requestFor("sample-city", "sample-place"));
    expect(response.status).toBe(404);
    expect(mocks.createCompletion).not.toHaveBeenCalled();
  });
});

describe("POST /api/guide provider failures", () => {
  const PROVIDER_TEXT = "Invalid API Key gsk_provider_detail model quota";

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    process.env.GROQ_API_KEY = "test-key";
    mocks.rateLimit.mockResolvedValue({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60_000,
    });
    mocks.getPublicCitySnapshot.mockResolvedValue(publicSnapshot());
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
  });

  it.each([
    [401, 502, "AI_PROVIDER_AUTH_FAILED", "critical", false],
    [403, 502, "AI_PROVIDER_AUTH_FAILED", "critical", false],
    [429, 502, "AI_PROVIDER_RATE_LIMITED", "warning", true],
    [400, 502, "AI_GUIDE_REQUEST_FAILED", "error", false],
    [503, 503, "AI_GUIDE_REQUEST_FAILED", "error", true],
  ] as const)(
    "provider %i returns %i with a generic message and records %s",
    async (providerStatus, responseStatus, code, severity, retryable) => {
      mocks.createCompletion.mockRejectedValue(
        Object.assign(new Error(`${providerStatus} ${PROVIDER_TEXT}`), { status: providerStatus }),
      );
      const events = captureOperationalEvents();

      const response = await POST(requestFor("sample-city", "sample-place"));
      const text = await response.text();

      expect(response.status).toBe(responseStatus);
      expect(JSON.parse(text)).toEqual({ error: "AI Guide is temporarily unavailable." });
      expect(text).not.toContain("Invalid API Key");
      expect(text).not.toContain("gsk_");
      expect(events()).toEqual([
        expect.objectContaining({
          event: "citywalk_operational_failure",
          category: "ai",
          code,
          severity,
          retryable,
          httpStatus: providerStatus,
        }),
      ]);
      expect(JSON.stringify(events())).not.toContain("Invalid API Key");
    },
  );

  it("treats an error without a usable status as a server failure", async () => {
    mocks.createCompletion.mockRejectedValue(
      Object.assign(new Error(PROVIDER_TEXT), { status: "401" }),
    );
    const events = captureOperationalEvents();

    const response = await POST(requestFor("sample-city", "sample-place"));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "AI Guide is temporarily unavailable." });
    expect(events()).toEqual([
      expect.objectContaining({ code: "AI_GUIDE_REQUEST_FAILED", retryable: true, httpStatus: 500 }),
    ]);
  });

  it("keeps an invalid tour context as a 400 request error without an operational event", async () => {
    mocks.createCompletion.mockRejectedValue(new InvalidTourContextError());
    const events = captureOperationalEvents();

    const response = await POST(requestFor("sample-city", "sample-place"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid tour context." });
    expect(events()).toEqual([]);
  });
});

function captureOperationalEvents() {
  const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
  return () => spy.mock.calls
    .map(([line]) => (typeof line === "string" ? safeJson(line) : undefined))
    .filter((value): value is Record<string, unknown> =>
      typeof value === "object" && value !== null &&
      (value as { event?: unknown }).event === "citywalk_operational_failure");
}

function safeJson(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}

function requestFor(citySlug: string, placeSlug: string) {
  return new Request("http://localhost/api/guide", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      citySlug,
      placeSlug,
      locale: "en",
      question: "When was this built?",
    }),
  });
}

function publicSnapshot() {
  return {
    city: {
      slug: "sample-city",
      content: { en: { name: "Sample City" } },
    },
    places: [{
      slug: "sample-place",
      city: "sample-city",
      category: "see",
      coordinates: { lat: 1, lng: 2 },
      durationMinutes: 20,
      environment: "outdoor",
      pricing: "free",
      tags: [],
      content: {
        en: { name: "Sample Place", shortDescription: "Public place." },
      },
    }],
    tours: [],
  };
}
