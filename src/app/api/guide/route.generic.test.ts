import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  getPublicCitySnapshot: vi.fn(),
  listVerifiedChunks: vi.fn(),
  rateLimit: vi.fn(),
  globalBudget: vi.fn(),
}));

vi.mock("groq-sdk", () => ({
  default: class MockGroq {
    chat = { completions: { create: mocks.createCompletion } };
  },
}));
vi.mock("@/lib/rateLimit", () => ({
  aiGuideRateLimit: { limit: mocks.rateLimit },
  aiGuideGlobalProviderBudget: { limit: mocks.globalBudget },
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
    mocks.globalBudget.mockResolvedValue({ success: true, limit: 120, remaining: 119, reset: Date.now() + 86_400_000 });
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
