import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  getPublicCitySnapshot,
  type PublicCitySnapshot,
} from "@/lib/content/publicRepository.server";
import { lubeckKnowledgeChunks } from "@/data/knowledge/lubeck";
import { getCityGuideEligibility, getGuideEligibility } from "@/lib/guideEligibility.server";
import type { VerifiedKnowledgeProvider } from "@/lib/verifiedKnowledge.server";

describe("getGuideEligibility", () => {
  let snapshot: PublicCitySnapshot;

  beforeAll(async () => {
    snapshot = await getPublicCitySnapshot("lubeck", "code");
  });

  it("enables only a published place with an active exact-locale chunk", async () => {
    await expect(getGuideEligibility({
      citySlug: "lubeck",
      placeSlug: "holstentor",
      source: "code",
      snapshot,
    })).resolves.toBe(true);
    await expect(getGuideEligibility({
      citySlug: "lubeck",
      placeSlug: "cafe-niederegger",
      source: "code",
      snapshot,
    })).resolves.toBe(false);
  });

  it("does not allow cross-city or unpublished place identity", async () => {
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue([{ id: "forged" }]),
    };
    await expect(getGuideEligibility({
      citySlug: "other-city",
      placeSlug: "holstentor",
      source: "code",
      snapshot,
      provider,
    })).resolves.toBe(false);
    expect(provider.listVerifiedChunks).not.toHaveBeenCalled();
  });

  it("returns false for an unknown place without querying trusted knowledge", async () => {
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue(lubeckKnowledgeChunks),
    };
    await expect(getGuideEligibility({
      citySlug: "lubeck",
      placeSlug: "unknown-place",
      source: "code",
      snapshot,
      provider,
    })).resolves.toBe(false);
    expect(provider.listVerifiedChunks).not.toHaveBeenCalled();
  });

  it("fails closed when the trusted provider is unavailable", async () => {
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockRejectedValue(new Error("database unavailable")),
    };
    await expect(getGuideEligibility({
      citySlug: "lubeck",
      placeSlug: "holstentor",
      source: "database",
      snapshot,
      provider,
    })).resolves.toBe(false);
  });
});

describe("getCityGuideEligibility", () => {
  let snapshot: PublicCitySnapshot;

  beforeAll(async () => {
    snapshot = await getPublicCitySnapshot("lubeck", "code");
  });

  it("requires verified exact-locale knowledge tied to a public city place", async () => {
    const holstentorChunk = lubeckKnowledgeChunks.find((chunk) =>
      chunk.placeSlug === "holstentor" && chunk.locale === "en"
    );
    if (!holstentorChunk) throw new Error("Expected a verified Holstentor English knowledge chunk.");
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue([holstentorChunk]),
    };

    await expect(getCityGuideEligibility({
      citySlug: "lubeck", source: "code", snapshot, provider,
    })).resolves.toBe(true);
    expect(provider.listVerifiedChunks).toHaveBeenCalledWith({
      citySlug: "lubeck",
      placeSlugs: expect.arrayContaining(["holstentor"]),
      locale: "en",
    });
  });

  it("does not enable the city guide for an empty verified result", async () => {
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue([]),
    };
    await expect(getCityGuideEligibility({
      citySlug: "lubeck", source: "code", snapshot, provider,
    })).resolves.toBe(false);
  });

  it("ignores verified chunks outside the public city, place, or source locale", async () => {
    const holstentorChunk = lubeckKnowledgeChunks.find((chunk) =>
      chunk.placeSlug === "holstentor" && chunk.locale === "en"
    );
    if (!holstentorChunk) throw new Error("Expected a verified Holstentor English knowledge chunk.");
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue([
        { ...holstentorChunk, citySlug: "other-city" },
        { ...holstentorChunk, placeSlug: "unpublished-place" },
        { ...holstentorChunk, locale: "de" },
      ]),
    };

    await expect(getCityGuideEligibility({
      citySlug: "lubeck", source: "code", snapshot, provider,
    })).resolves.toBe(false);
  });

  it("fails closed if city CMS source validation fails", async () => {
    const holstentorChunk = lubeckKnowledgeChunks.find((chunk) =>
      chunk.placeSlug === "holstentor" && chunk.locale === "en"
    );
    if (!holstentorChunk) throw new Error("Expected a verified Holstentor English knowledge chunk.");
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue([holstentorChunk]),
      filterCityCmsSources: vi.fn().mockRejectedValue(new Error("source validation unavailable")),
    };

    await expect(getCityGuideEligibility({
      citySlug: "lubeck", source: "database", snapshot, provider,
    })).resolves.toBe(false);
  });

  it("does not trust CMS filtering output outside the public city scope", async () => {
    const holstentorChunk = lubeckKnowledgeChunks.find((chunk) =>
      chunk.placeSlug === "holstentor" && chunk.locale === "en"
    );
    if (!holstentorChunk) throw new Error("Expected a verified Holstentor English knowledge chunk.");
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue([holstentorChunk]),
      filterCityCmsSources: vi.fn().mockResolvedValue([
        { ...holstentorChunk, citySlug: "other-city" },
      ]),
    };

    await expect(getCityGuideEligibility({
      citySlug: "lubeck", source: "database", snapshot, provider,
    })).resolves.toBe(false);
  });

  it("returns false for an unknown city and never queries its knowledge", async () => {
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue(lubeckKnowledgeChunks),
    };

    await expect(getCityGuideEligibility({
      citySlug: "unknown-city", source: "code", snapshot, provider,
    })).resolves.toBe(false);
    expect(provider.listVerifiedChunks).not.toHaveBeenCalled();
  });

  it("returns false when the city is not in the published source", async () => {
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue(lubeckKnowledgeChunks),
    };

    await expect(getCityGuideEligibility({
      citySlug: "unknown-city", source: "code", provider,
    })).resolves.toBe(false);
    expect(provider.listVerifiedChunks).not.toHaveBeenCalled();
  });

  it("returns false when the public city has no public places", async () => {
    const provider: VerifiedKnowledgeProvider = {
      listVerifiedChunks: vi.fn().mockResolvedValue(lubeckKnowledgeChunks),
    };
    const emptySnapshot = { ...snapshot, places: [], seasonalExperiences: [] };

    await expect(getCityGuideEligibility({
      citySlug: "lubeck", source: "code", snapshot: emptySnapshot, provider,
    })).resolves.toBe(false);
    expect(provider.listVerifiedChunks).not.toHaveBeenCalled();
  });
});
