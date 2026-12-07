import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

/**
 * Contract between GET /api/guide/eligibility and POST /api/guide.
 * Both routes run unmocked over one shared public snapshot and one verified
 * knowledge provider, so eligibility can never advertise a chat that the POST
 * rejects, and an ineligible chat can never return grounded sources.
 */
const state = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  getPublicCitySnapshot: vi.fn(),
  provider: undefined as unknown,
}));

vi.mock("groq-sdk", () => ({
  default: class MockGroq {
    chat = { completions: { create: state.createCompletion } };
  },
}));
vi.mock("@/lib/rateLimit", () => ({
  aiGuideRateLimit: {
    limit: vi.fn().mockResolvedValue({ success: true, limit: 10, remaining: 9, reset: Date.now() + 60_000 }),
  },
}));
vi.mock("@/lib/guideAllowance.server", () => ({
  enforceGuideDailyAllowance: vi.fn().mockResolvedValue({
    success: true, limit: 3, remaining: 2, reset: Date.now() + 86_400_000, tier: "free",
  }),
}));
vi.mock("@/lib/content/source", () => ({ getContentSource: () => "database" }));
vi.mock("@/lib/content/publicRepository.server", async () => {
  const actual = await vi.importActual<typeof import("@/lib/content/publicRepository.server")>(
    "@/lib/content/publicRepository.server",
  );
  return { ...actual, getPublicCitySnapshot: state.getPublicCitySnapshot };
});
vi.mock("@/lib/verifiedKnowledge.server", async () => {
  const actual = await vi.importActual<typeof import("@/lib/verifiedKnowledge.server")>(
    "@/lib/verifiedKnowledge.server",
  );
  return { ...actual, getVerifiedKnowledgeProvider: () => state.provider };
});

import { GET } from "@/app/api/guide/eligibility/route";
import { POST } from "@/app/api/guide/route";
import type { KnowledgeChunk } from "@/lib/knowledge";
import { StaticVerifiedKnowledgeProvider } from "@/lib/verifiedKnowledge.server";

const TRUSTED_URL = "https://example.com/trusted-source";

const verified = (overrides: Partial<KnowledgeChunk> = {}): KnowledgeChunk => ({
  id: `chunk-${overrides.citySlug ?? "sample-city"}-${overrides.placeSlug ?? "sample-place"}-${overrides.locale ?? "en"}`,
  citySlug: "sample-city",
  placeSlug: "sample-place",
  locale: "en",
  text: "Sample Place is a verified landmark worth a visit.",
  topics: ["history"],
  priority: 1,
  source: { label: "Official sample source", url: TRUSTED_URL, type: "official", verifiedAt: "2026-09-08" },
  ...overrides,
});

/** Static provider plus the CMS source gate the database-backed provider applies. */
function providerWith(chunks: readonly KnowledgeChunk[]) {
  const base = new StaticVerifiedKnowledgeProvider(chunks);
  return {
    listVerifiedChunks: vi.fn(base.listVerifiedChunks.bind(base)),
    filterCityCmsSources: vi.fn(async (_citySlug: string, list: readonly KnowledgeChunk[]) =>
      list.filter(chunk => chunk.source.url === TRUSTED_URL)),
  };
}

function publicSnapshot() {
  return {
    city: { slug: "sample-city", content: { en: { name: "Sample City" } } },
    places: [{
      slug: "sample-place",
      city: "sample-city",
      category: "see",
      coordinates: { lat: 1, lng: 2 },
      durationMinutes: 20,
      environment: "indoor",
      pricing: "free",
      tags: [],
      content: { en: { name: "Sample Place", shortDescription: "Public place." } },
    }],
    tours: [],
  };
}

const eligibility = async (query: string) => {
  const response = await GET(new Request(`https://citywalk.example/api/guide/eligibility${query}`));
  return { status: response.status, cache: response.headers.get("Cache-Control"), body: await response.json() };
};

const ask = async (body: Record<string, unknown>) => {
  const response = await POST(new Request("https://citywalk.example/api/guide", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ citySlug: "sample-city", locale: "en", ...body }),
  }));
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.GROQ_API_KEY = "test-key";
  state.getPublicCitySnapshot.mockResolvedValue(publicSnapshot());
  state.createCompletion.mockResolvedValue({
    choices: [{ message: { content: JSON.stringify({
      answer: "Sample Place is a verified landmark worth a visit.",
      groundingStatus: "grounded",
      usedChunkIds: [verified().id],
    }) } }],
  });
});

describe("City Chat eligibility ↔ POST contract", () => {
  it.each<[string, readonly KnowledgeChunk[], boolean]>([
    ["verified English knowledge on a public place", [verified()], true],
    ["no verified knowledge", [], false],
    ["verified knowledge only in another source locale", [verified({ locale: "de" })], false],
    ["verified knowledge for a place outside the public snapshot", [verified({ placeSlug: "draft-place" })], false],
    ["verified knowledge for the same place slug in another city", [verified({ citySlug: "other-city" })], false],
    ["verified knowledge whose source fails CMS validation", [verified({ source: {
      label: "Unlinked source", url: "https://example.com/unlinked", type: "official", verifiedAt: "2026-09-08",
    } })], false],
  ])("%s", async (_name, chunks, expected) => {
    state.provider = providerWith(chunks);

    const gate = await eligibility("?citySlug=sample-city&scope=city");
    expect(gate).toEqual({ status: 200, cache: "private, no-store", body: { eligible: expected } });

    const chat = await ask({ scope: "city", question: "What places do you recommend for a visit?" });
    // An eligible City Chat is never rejected by the POST contract.
    expect(chat.status).toBe(200);
    // Grounded sources appear exactly when eligibility was granted.
    expect(chat.body.sources.length > 0).toBe(expected);
    if (!expected) expect(chat.body.allowance).toBeUndefined();
  });

  it("is rejected consistently when the city is not public", async () => {
    state.provider = providerWith([verified()]);
    state.getPublicCitySnapshot.mockRejectedValue(new Error("not found"));

    await expect(eligibility("?citySlug=unknown-city&scope=city"))
      .resolves.toMatchObject({ status: 200, body: { eligible: false } });
    expect((await ask({ citySlug: "unknown-city", scope: "city", question: "What do you recommend?" })).status).toBe(404);
    expect(state.createCompletion).not.toHaveBeenCalled();
  });

  it("uses the same scope rules: a city request may not carry a place slug", async () => {
    state.provider = providerWith([verified()]);

    expect((await eligibility("?citySlug=sample-city&scope=city&placeSlug=sample-place")).status).toBe(400);
    expect((await ask({ scope: "city", placeSlug: "sample-place", question: "What do you recommend?" })).status).toBe(400);
    expect(state.createCompletion).not.toHaveBeenCalled();
  });
});

describe("Place Chat eligibility ↔ POST contract", () => {
  it.each<[string, string, readonly KnowledgeChunk[], boolean]>([
    ["verified English knowledge", "sample-place", [verified()], true],
    ["no verified knowledge", "sample-place", [], false],
    ["knowledge only in another source locale", "sample-place", [verified({ locale: "de" })], false],
    ["an unknown place", "unknown-place", [verified({ placeSlug: "unknown-place" })], false],
  ])("%s", async (_name, placeSlug, chunks, expected) => {
    state.provider = providerWith(chunks);

    for (const query of [
      `?citySlug=sample-city&placeSlug=${placeSlug}`,
      `?citySlug=sample-city&scope=place&placeSlug=${placeSlug}`,
    ]) {
      await expect(eligibility(query))
        .resolves.toEqual({ status: 200, cache: "private, no-store", body: { eligible: expected } });
    }

    const chat = await ask({ placeSlug, question: "When was this built?" });
    expect(chat.status).toBe(expected ? 200 : 404);
    if (!expected) expect(state.createCompletion).not.toHaveBeenCalled();
  });
});
