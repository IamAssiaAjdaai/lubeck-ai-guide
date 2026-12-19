import { describe, expect, it } from "vitest";
import { calculateDistanceMeters } from "./distance";
import type { TourBuilderPlace } from "./tourBuilder";
import {
  WALK_DETOUR_FACTOR,
  WALK_STOP_MAX_MINUTES,
  buildWalk,
  measureWalk,
  walkStopMinutes,
  type WalkSettings,
} from "./walkPlanner";

// #500: an old-town grid like Lübeck's: places about 200 m apart whose full visit
// times (25–90 min) are museum visits, not walk stops.
const visitTimes = [25, 30, 35, 40, 45, 60, 75, 90, 30, 35, 25, 60, 40, 30, 45, 35];
const places: TourBuilderPlace[] = visitTimes.map((durationMinutes, index) => ({
  slug: `place-${index}`,
  category: "see",
  coordinates: { lat: 53.866 + Math.floor(index / 4) * 0.0018, lng: 10.684 + (index % 4) * 0.003 },
  durationMinutes,
  tags: index % 2 ? ["architecture"] : ["history"],
}));
const start = { ...places[0]!.coordinates };
// The planner's own defaults: 120 minutes, history + architecture, balanced, loop.
const defaults: WalkSettings = {
  minutes: 120, start, finish: { ...start },
  interests: ["history", "architecture"], categories: [], walking: "balanced",
};
const stopsFor = (minutes: number, walking: WalkSettings["walking"] = "balanced") =>
  buildWalk(places, { ...defaults, minutes, walking }).places.length;

describe("[C4] walk duration → stop count", () => {
  it("fits at least three stops into a 60-minute walk", () => {
    expect(stopsFor(60)).toBeGreaterThanOrEqual(3);
  });

  it("adds stops as the walk gets longer", () => {
    for (const walking of ["easy", "balanced", "long"] as const) {
      const counts = [30, 60, 120, 180].map(minutes => stopsFor(minutes, walking));
      for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]!);
      expect(counts[3]).toBeGreaterThan(counts[1]!);
    }
    expect(stopsFor(120)).toBeGreaterThan(stopsFor(60));
    expect(stopsFor(180)).toBeGreaterThan(stopsFor(120));
  });

  it("keeps every walk inside its time budget", () => {
    for (const minutes of [30, 45, 60, 90, 120, 180, 240]) {
      const route = buildWalk(places, { ...defaults, minutes });
      expect(route.minutes).toBeLessThanOrEqual(minutes);
      expect(route.places.length).toBeGreaterThan(0);
    }
  });

  it("counts at most 15 minutes per stop and returns the original places", () => {
    const route = buildWalk(places, defaults);
    expect(route.visitMinutes).toBe(route.places.length * WALK_STOP_MAX_MINUTES);
    for (const place of route.places) expect(places).toContain(place);
    expect(walkStopMinutes({ durationMinutes: 90 })).toBe(15);
    expect(walkStopMinutes({ durationMinutes: 10 })).toBe(10);
  });

  it("accepting the planner defaults always builds a valid walk", () => {
    const route = buildWalk(places, defaults);
    expect(route.places.length).toBeGreaterThanOrEqual(3);
    expect(route.minutes).toBeLessThanOrEqual(defaults.minutes);
    expect(route.finish).toEqual(start);
  });
});

describe("[C4] street detour factor", () => {
  it("estimates street distance and walking time 30% above the straight line", () => {
    const a = { lat: 53.865, lng: 10.686 };
    const b = { lat: 53.865, lng: 10.686 + 0.01524 }; // about 1 km east
    const straight = calculateDistanceMeters(a, b)!;
    const route = measureWalk([], a, b);
    expect(WALK_DETOUR_FACTOR).toBe(1.3);
    expect(route.distance).toBeCloseTo(straight * 1.3, 6);
    // 1.3 km at 4.8 km/h ≈ 16 minutes, not the straight-line 12.
    expect(route.walkingMinutes).toBe(16);
  });
});
