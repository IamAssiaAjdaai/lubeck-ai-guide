import { describe, expect, it } from "vitest";

import { buildDashboardOverview, displayName } from "@/lib/admin/dashboard/overview";

const city = { id: 1, name: "Lübeck", publicationStatus: "draft", localizations: [{ locale: "en", name: "Lübeck" }, { locale: "de", name: "Lübeck" }] };
const place = (id: number, status: string, locales: string[], cityId = 1) => ({
  id, cityId, slug: `p-${id}`, publicationStatus: status,
  localizations: locales.map((locale) => ({ locale, name: `Place ${id} ${locale}` })),
});

describe("buildDashboardOverview", () => {
  it("counts totals and published share per city", () => {
    const overview = buildDashboardOverview({
      cities: [city],
      places: [place(1, "published", ["en", "de"]), place(2, "draft", ["en", "de"]), place(3, "in_review", ["en"])],
      tours: [{ id: 9, cityId: 1, slug: "old-town", publicationStatus: "draft", localizations: [] }],
      placeIdsWithImage: new Set([1, 2, 3]),
    });
    expect(overview.totals).toEqual({ places: 3, publishedPlaces: 1, tours: 1, draftTours: 1, languages: 2, inReview: 1 });
    expect(overview.cities[0]).toMatchObject({ placeCount: 3, publishedPlaceCount: 1, tourCount: 1, languageCount: 2, publishedShare: 33 });
  });

  it("lists review first, then missing images and translations", () => {
    const overview = buildDashboardOverview({
      cities: [city],
      places: [place(1, "draft", ["en"]), place(2, "in_review", ["en", "de"])],
      tours: [{ id: 5, cityId: 1, slug: "harbour", publicationStatus: "in_review", localizations: [{ locale: "en", title: "Harbour walk" }] }],
      placeIdsWithImage: new Set([2]),
    });
    expect(overview.attention.map(({ kind, title }) => [kind, title])).toEqual([
      ["in_review", "Harbour walk"],
      ["in_review", "Place 2 en"],
      ["missing_image", "Place 1 en"],
      ["missing_translation", "Place 1 en"],
    ]);
    expect(overview.attention[3]?.detail).toBe("Text missing in DE");
    expect(overview.attention[0]?.href).toBe("/admin/tours/5");
  });

  it("ignores rows outside the cities in scope and archived places", () => {
    const overview = buildDashboardOverview({
      cities: [city],
      places: [place(7, "draft", ["en"], 2), place(8, "archived", ["en"])],
      tours: [],
      placeIdsWithImage: new Set(),
    });
    expect(overview.totals.places).toBe(1);
    expect(overview.attention).toEqual([]);
  });

  it("caps the attention list but reports the full total", () => {
    const places = Array.from({ length: 10 }, (_, i) => place(i + 1, "in_review", ["en", "de"]));
    const overview = buildDashboardOverview({ cities: [city], places, tours: [], placeIdsWithImage: new Set(places.map(({ id }) => id)) });
    expect(overview.attention).toHaveLength(6);
    expect(overview.attentionTotal).toBe(10);
  });

  it("returns null share for a city without places", () => {
    expect(buildDashboardOverview({ cities: [city], places: [], tours: [], placeIdsWithImage: new Set() }).cities[0]?.publishedShare).toBeNull();
  });
});

describe("displayName", () => {
  it("prefers English, then the first localization, then the fallback", () => {
    expect(displayName([{ locale: "de", name: "A" }, { locale: "en", name: "B" }], "x")).toBe("B");
    expect(displayName([{ locale: "de", name: "A" }], "x")).toBe("A");
    expect(displayName([], "x")).toBe("x");
  });
});
