import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  getPublicCitySnapshot: vi.fn(),
  listVerifiedChunks: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("groq-sdk", () => ({
  default: class MockGroq {
    chat = { completions: { create: mocks.createCompletion } };
  },
}));
vi.mock("@/lib/rateLimit", () => ({
  aiGuideRateLimit: { limit: mocks.rateLimit },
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

  it.each(["de", "en", "da", "es", "nl", "sv"])("uses a published city catalog and locale %s without requiring a current place", async locale => {
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale, question: "What places do you recommend for a visit?",
        history: [{ role: "user", text: "Tell me about Sample Place." }, { role: "assistant", text: "It is in Sample City." }] }),
    }));
    expect(response.status).toBe(200);
    expect(mocks.listVerifiedChunks).toHaveBeenCalledWith({ citySlug: "sample-city", placeSlugs: ["sample-place"], locale: "en" });
    // City Chat is rendered on the server: no model call, history never reaches a model.
    expect(mocks.createCompletion).not.toHaveBeenCalled();
    const body = await response.json();
    expect(body.answer).toContain("Sample Place");
    expect(body.answer).not.toContain("It is in Sample City.");
    expect(body.sources).toEqual([expect.objectContaining({ url: chunk.source.url })]);
    expect(body.allowance).toBeUndefined();
  });

  it("returns only server-validated recommendations without calling the model", async () => {
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale: "en", question: "Would you recommend a visit to Sample Place?" }),
    }));
    const data = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mocks.createCompletion).not.toHaveBeenCalled();
    expect(data.answer).toContain("Sample Place");
    expect(data.sources).toEqual([expect.objectContaining({ url: chunk.source.url, chunkIds: [chunk.id] })]);
  });

  it("answers City Chat without an AI provider key and without the AI allowance", async () => {
    mocks.listVerifiedChunks.mockResolvedValue([chunk]);
    delete process.env.GROQ_API_KEY;
    const { enforceGuideDailyAllowance } = await import("@/lib/guideAllowance.server");
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ citySlug: "sample-city", scope: "city", locale: "en", question: "What places do you recommend for a visit?",
        requestId: "123e4567-e89b-42d3-a456-426614174000" }),
    }));
    expect(response.status).toBe(200);
    expect(enforceGuideDailyAllowance).not.toHaveBeenCalled();
    expect(mocks.createCompletion).not.toHaveBeenCalled();
    expect((await response.json()).allowance).toBeUndefined();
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
