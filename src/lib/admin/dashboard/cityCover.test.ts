import { describe, expect, it } from "vitest";

import { isCoverEligible, pickCityCovers, type CoverCandidate } from "@/lib/admin/dashboard/cityCover";

const base: CoverCandidate = {
  cityId: 1, purpose: "hero", position: 0, locale: "", assetCityId: 1, kind: "image",
  approvalStatus: "approved", sourceType: "upload", objectKey: "k/1", archived: false, rightsCleared: true,
};

describe("isCoverEligible", () => {
  it("accepts an approved, rights-cleared uploaded image of the same city", () => {
    expect(isCoverEligible(base)).toBe(true);
  });
  it.each([
    ["rights not verified", { rightsCleared: false }],
    ["not approved", { approvalStatus: "pending_review" }],
    ["archived", { archived: true }],
    ["external source", { sourceType: "external" }],
    ["not an image", { kind: "audio" }],
    ["no stored object", { objectKey: null }],
    ["asset from another city", { assetCityId: 2 }],
    ["gallery purpose", { purpose: "gallery" }],
  ])("rejects when %s", (_, patch) => {
    expect(isCoverEligible({ ...base, ...patch })).toBe(false);
  });
});

describe("pickCityCovers", () => {
  it("prefers hero over card, the shared locale, then the lowest position", () => {
    const picked = pickCityCovers([
      { ...base, purpose: "card", objectKey: "card" },
      { ...base, position: 2, objectKey: "hero-2" },
      { ...base, locale: "de", objectKey: "hero-de" },
      { ...base, position: 1, objectKey: "hero-1" },
    ]);
    expect(picked.get(1)?.objectKey).toBe("hero-1");
  });
  it("falls back to a card image and skips ineligible heroes", () => {
    const picked = pickCityCovers([
      { ...base, rightsCleared: false, objectKey: "hero-uncleared" },
      { ...base, purpose: "card", objectKey: "card" },
    ]);
    expect(picked.get(1)?.objectKey).toBe("card");
  });
  it("keeps one cover per city and none when nothing qualifies", () => {
    const picked = pickCityCovers([base, { ...base, cityId: 2, assetCityId: 2, objectKey: "k/2" }, { ...base, cityId: 3, assetCityId: 3, archived: true }]);
    expect([...picked.keys()]).toEqual([1, 2]);
  });
});
