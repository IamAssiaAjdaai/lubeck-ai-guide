import { describe, expect, it } from "vitest";
import { buildWalk, type WalkSettings } from "./walkPlanner";
import type { TourBuilderPlace } from "./tourBuilder";

const places: TourBuilderPlace[] = [
  { slug: "alpha", category: "see", coordinates: { lat: 53.865, lng: 10.686 }, durationMinutes: 10, tags: ["history"] },
  { slug: "beta", category: "see", coordinates: { lat: 53.866, lng: 10.687 }, durationMinutes: 10, tags: ["architecture"] },
  { slug: "gamma", category: "see", coordinates: { lat: 53.867, lng: 10.688 }, durationMinutes: 10, tags: ["history"] },
];
const settings: WalkSettings = {
  minutes: 120, start: { lat: 53.865, lng: 10.686 },
  interests: ["history"], walking: "long",
};
describe("explicit personalized-walk place selections", () => {
  it("retains exactly the user's picks across preference regeneration", () => {
    for (const walking of ["long", "balanced", "easy"] as const) {
      const route = buildWalk(places, { ...settings, walking, selectedPlaceSlugs: ["beta", "gamma"] });
      expect(new Set(route.places.map(place => place.slug))).toEqual(new Set(["beta", "gamma"]));
      expect(route.places).toHaveLength(2);
    }
  });
  it("rejects duplicate, unknown and empty selections without falling back to other places", () => {
    for (const selectedPlaceSlugs of [[], ["alpha", "alpha"], ["missing"]]) {
      expect(() => buildWalk(places, { ...settings, selectedPlaceSlugs })).toThrow();
    }
  });
  it("fails visibly if a selected place cannot fit, rather than silently dropping it", () => {
    expect(() => buildWalk(places, {
      ...settings, minutes: 1, selectedPlaceSlugs: ["alpha", "beta"],
    })).toThrow(/Selected places/);
    const unavailable = places.map(place => place.slug === "beta" ? { ...place, status: "closed" as const } : place);
    expect(() => buildWalk(unavailable, { ...settings, selectedPlaceSlugs: ["beta"] })).toThrow(/Selected places/);
  });
  it("finds an order that fits when the interest-first order does not", () => {
    // 1 km of longitude at this latitude is about 0.01524 degrees.
    const km = 0.01524;
    const start = { lat: 53.865, lng: 10.686 };
    const west = { slug: "west", category: "see" as const, coordinates: { lat: 53.865, lng: 10.686 - km }, durationMinutes: 10 };
    const east = { slug: "east", category: "see" as const, coordinates: { lat: 53.865, lng: 10.686 + km }, durationMinutes: 10, tags: ["history"] };
    const finish = { lat: 53.865, lng: 10.686 + 1.2 * km };
    // With the 1.3 street-detour factor (#500): interest-first visits east, then
    // west, then walks back east: ~105 min. West first, then east, then finish:
    // ~72 min, inside the 80-minute budget.
    const route = buildWalk([west, east], {
      ...settings, minutes: 80, start, finish, selectedPlaceSlugs: ["east", "west"],
    });
    expect(route.places.map(place => place.slug)).toEqual(["west", "east"]);
    expect(route.minutes).toBeLessThanOrEqual(80);
  });
  it("orders many selected places to the shortest walk deterministically", () => {
    const line = Array.from({ length: 14 }, (_, index) => ({
      slug: `stop-${index}`, category: "see" as const,
      coordinates: { lat: 53.865, lng: 10.686 + index * 0.003 }, durationMinutes: 5,
    }));
    const shuffled = [...line].reverse();
    const selectedPlaceSlugs = shuffled.map(place => place.slug);
    const first = buildWalk(shuffled, { ...settings, minutes: 300, selectedPlaceSlugs });
    const second = buildWalk(shuffled, { ...settings, minutes: 300, selectedPlaceSlugs });
    expect(first.places.map(place => place.slug)).toEqual(line.map(place => place.slug));
    expect(second.places.map(place => place.slug)).toEqual(first.places.map(place => place.slug));
  });
  it("preserves existing unselected planning", () => {
    expect(buildWalk(places, settings).places.length).toBeGreaterThan(0);
  });
});
