import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { StaticVerifiedKnowledgeProvider } from "@/lib/verifiedKnowledge.server";
import type { KnowledgeChunk } from "@/lib/knowledge";

const chunks: readonly KnowledgeChunk[] = [
  {
    id: "sample-en",
    citySlug: "sample-city",
    placeSlug: "sample-place",
    locale: "en",
    text: "Verified English evidence.",
    topics: ["history"],
    priority: 1,
    source: {
      label: "Official source",
      url: "https://example.com/source",
      type: "official",
      verifiedAt: "2026-09-08",
    },
  },
  {
    id: "sample-fr",
    citySlug: "sample-city",
    placeSlug: "sample-place",
    locale: "fr",
    text: "Preuve française vérifiée.",
    topics: ["history"],
    priority: 1,
    source: {
      label: "Source officielle",
      url: "https://example.com/source",
      type: "official",
      verifiedAt: "2026-09-08",
    },
  },
];

describe("StaticVerifiedKnowledgeProvider", () => {
  it("filters city, place, and locale before retrieval", async () => {
    const provider = new StaticVerifiedKnowledgeProvider(chunks);
    await expect(provider.listVerifiedChunks({
      citySlug: "sample-city",
      placeSlug: "sample-place",
      locale: "en",
    })).resolves.toEqual([chunks[0]]);
    await expect(provider.listVerifiedChunks({
      citySlug: "other-city",
      placeSlug: "sample-place",
      locale: "en",
    })).resolves.toEqual([]);
    await expect(provider.listVerifiedChunks({
      citySlug: "sample-city",
      placeSlug: "sample-place",
      locale: "de",
    })).resolves.toEqual([]);
  });

  it("filters a multi-place city scope by city, listed places, and exact locale", async () => {
    const other = (overrides: Partial<KnowledgeChunk>): KnowledgeChunk => ({ ...chunks[0], ...overrides });
    const provider = new StaticVerifiedKnowledgeProvider([
      ...chunks,
      other({ id: "second-en", placeSlug: "second-place" }),
      other({ id: "unlisted-en", placeSlug: "unlisted-place" }),
      other({ id: "other-city-en", citySlug: "other-city" }),
    ]);

    const result = await provider.listVerifiedChunks({
      citySlug: "sample-city",
      placeSlugs: ["sample-place", "second-place"],
      locale: "en",
    });
    expect(result.map(({ id }) => id)).toEqual(["sample-en", "second-en"]);
    await expect(provider.listVerifiedChunks({
      citySlug: "sample-city", placeSlugs: [], locale: "en",
    })).resolves.toEqual([]);
    await expect(provider.listVerifiedChunks({
      citySlug: "sample-city", placeSlugs: ["sample-place"], locale: "de",
    })).resolves.toEqual([]);
  });
});
