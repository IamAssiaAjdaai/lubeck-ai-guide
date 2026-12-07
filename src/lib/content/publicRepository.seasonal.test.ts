import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { filterSeasonalSnapshot, type PublicCitySnapshot } from "@/lib/content/publicRepository.server";

const market = {
  startDate: "2026-11-23",
  endDate: "2026-12-30",
  weeklyHours: { mon: "11:00-21:00", wed: "11:00-21:00", thu: "11:00-21:00", sat: "11:00-22:00" },
  closedDates: ["2026-12-24", "2026-12-25"],
};
const summerFestival = { startDate: "2026-06-01", endDate: "2026-06-03", weeklyHours: { mon: "11:00-18:00" } };
const springFair = { startDate: "2027-03-01", endDate: "2027-03-10", weeklyHours: { mon: "11:00-18:00" } };

function snapshot(tourStops: readonly string[][]): PublicCitySnapshot {
  return {
    city: { slug: "lubeck", timezone: "Europe/Berlin", content: {} },
    places: [
      { slug: "holstentor" },
      { slug: "marienkirche" },
      { slug: "weihnachtsmarkt", status: "seasonal", season: market },
      { slug: "sommerfest", status: "seasonal", season: summerFestival },
      { slug: "fruehlingsmarkt", status: "seasonal", season: springFair },
    ],
    tours: tourStops.map((stops, index) => ({
      slug: `tour-${index}`,
      stops: stops.map((placeSlug, order) => ({ placeSlug, order })),
    })),
    media: { places: Object.fromEntries(
      ["holstentor", "weihnachtsmarkt", "sommerfest", "fruehlingsmarkt"].map(slug => [slug, []]),
    ) },
  } as unknown as PublicCitySnapshot;
}

const slugs = (items: readonly { slug: string }[]) => items.map(({ slug }) => slug);

describe("filterSeasonalSnapshot", () => {
  // 2026-12-24 is a closed date inside the market season; 22:30 UTC on
  // 2026-12-02 is after the market's opening hours on an in-season day.
  const closedDay = new Date("2026-12-24T11:00:00Z");
  const closedNight = new Date("2026-12-02T22:30:00Z");
  const openHours = new Date("2026-12-02T12:00:00Z");

  it.each([["a closed date", closedDay], ["the night", closedNight]])(
    "keeps a tour whose seasonal stop is closed on %s and marks that stop",
    (_label, now) => {
      const result = filterSeasonalSnapshot(snapshot([["holstentor", "weihnachtsmarkt", "marienkirche"]]), now);
      expect(result.tours).toHaveLength(1);
      expect(result.tours[0]!.stops).toEqual([
        { placeSlug: "holstentor", order: 0 },
        { placeSlug: "weihnachtsmarkt", order: 1, availability: "closed" },
        { placeSlug: "marienkirche", order: 2 },
      ]);
    },
  );

  it("marks an open seasonal stop as open", () => {
    const result = filterSeasonalSnapshot(snapshot([["holstentor", "weihnachtsmarkt"]]), openHours);
    expect(result.tours[0]!.stops[1]).toEqual({ placeSlug: "weihnachtsmarkt", order: 1, availability: "open" });
  });

  it("decides place membership by local date, not opening hours", () => {
    for (const now of [closedDay, closedNight, openHours]) {
      const result = filterSeasonalSnapshot(snapshot([]), now);
      expect(slugs(result.places)).toEqual(["holstentor", "marienkirche", "weihnachtsmarkt"]);
      expect(slugs(result.seasonalExperiences ?? [])).toEqual(["weihnachtsmarkt", "fruehlingsmarkt"]);
    }
  });

  it("removes stops outside their season and keeps the remaining tour", () => {
    const result = filterSeasonalSnapshot(
      snapshot([["holstentor", "sommerfest", "marienkirche", "fruehlingsmarkt"]]),
      openHours,
    );
    expect(result.tours[0]!.stops.map(({ placeSlug }) => placeSlug)).toEqual(["holstentor", "marienkirche"]);
  });

  it("hides a tour only when fewer than two stops remain", () => {
    const result = filterSeasonalSnapshot(
      snapshot([["holstentor", "sommerfest"], ["sommerfest", "fruehlingsmarkt"], ["holstentor", "weihnachtsmarkt"]]),
      closedDay,
    );
    expect(slugs(result.tours)).toEqual(["tour-2"]);
  });

  it("returns an unchanged tour without seasonal stops as the same object", () => {
    const input = snapshot([["holstentor", "marienkirche"]]);
    expect(filterSeasonalSnapshot(input, closedDay).tours[0]).toBe(input.tours[0]);
  });

  it("removes expired seasonal places and keeps upcoming ones discoverable", () => {
    const result = filterSeasonalSnapshot(snapshot([]), new Date("2026-12-31T12:00:00Z"));
    expect(slugs(result.places)).toEqual(["holstentor", "marienkirche"]);
    expect(slugs(result.seasonalExperiences ?? [])).toEqual(["fruehlingsmarkt"]);
    expect(Object.keys(result.media!.places)).toEqual(["holstentor", "fruehlingsmarkt"]);
  });
});
