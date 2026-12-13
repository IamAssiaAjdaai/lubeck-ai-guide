import { describe, expect, it } from "vitest";

import { matchRank, normalizeSearchQuery, searchAdminContent, type SearchInput } from "@/lib/admin/search/search";

const input: SearchInput = {
  cityNames: new Map([[1, "Lübeck"]]),
  places: [
    { id: 1, cityId: 1, slug: "holstentor", publicationStatus: "published", localizations: [{ locale: "en", name: "Holstentor" }] },
    { id: 2, cityId: 1, slug: "cafe-niederegger", publicationStatus: "draft", localizations: [{ locale: "de", name: "Café Niederegger" }] },
    { id: 3, cityId: 2, slug: "holsten-other-city", publicationStatus: "draft", localizations: [] },
  ],
  tours: [{ id: 5, cityId: 1, slug: "old-town", publicationStatus: "in_review", localizations: [{ locale: "en", title: "Holsten and the old town" }] }],
  media: [
    { id: 9, cityId: 1, originalFilename: "holstentor-night.jpg", kind: "image", approvalStatus: "approved" },
    { id: 10, cityId: 1, originalFilename: "holstentor-old.jpg", kind: "image", approvalStatus: "archived" },
  ],
};

describe("normalizeSearchQuery", () => {
  it("trims, collapses spaces and enforces the length bounds", () => {
    expect(normalizeSearchQuery("  holsten   tor ")).toBe("holsten tor");
    expect(normalizeSearchQuery("h")).toBeNull();
    expect(normalizeSearchQuery(undefined)).toBeNull();
    expect(normalizeSearchQuery("x".repeat(200))).toHaveLength(80);
  });
});

describe("matchRank", () => {
  it("ranks exact, prefix, word prefix and substring, ignoring accents and case", () => {
    expect(matchRank("holstentor", ["Holstentor"])).toBe(0);
    expect(matchRank("holst", ["Holstentor"])).toBe(1);
    expect(matchRank("nieder", ["Café Niederegger"])).toBe(2);
    expect(matchRank("cafe", ["Café Niederegger"])).toBe(1);
    expect(matchRank("tento", ["Holstentor"])).toBe(3);
    expect(matchRank("zzz", ["Holstentor", null])).toBeNull();
  });
});

describe("searchAdminContent", () => {
  it("finds places, walks and media in scope, best matches first", () => {
    const { results, total } = searchAdminContent("holsten", input);
    expect(results.map(({ kind, id }) => `${kind}:${id}`)).toEqual(["place:1", "tour:5", "media:9"]);
    expect(total).toBe(3);
    expect(results[0]).toMatchObject({ href: "/admin/places/1", detail: "Place · Lübeck · Published" });
    expect(results[1]?.detail).toBe("Walk · Lübeck · In review");
  });

  it("never returns rows from cities outside scope or archived media", () => {
    const ids = searchAdminContent("holsten", input).results.map(({ kind, id }) => `${kind}:${id}`);
    expect(ids).not.toContain("place:3");
    expect(ids).not.toContain("media:10");
  });

  it("caps results at 20 but reports the total", () => {
    const places = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, cityId: 1, slug: `stop-${i}`, publicationStatus: "draft", localizations: [] }));
    const { results, total } = searchAdminContent("stop", { ...input, places, tours: [], media: [] });
    expect(results).toHaveLength(20);
    expect(total).toBe(25);
  });
});
