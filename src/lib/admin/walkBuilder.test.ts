import { describe, expect, it } from "vitest";

import { moveItem, projectStops, searchPlaces, summarizeWalk, type BuilderPlace } from "@/lib/admin/walkBuilder";

const place = (id: number, name: string, lat: number, lng: number, published = true): BuilderPlace =>
  ({ id, cityId: 1, name, lat, lng, visitMinutes: 20, published });
const holstentor = place(1, "Holstentor", 53.8661, 10.6797);
const marienkirche = place(2, "St. Marien", 53.8676, 10.6852);
const draft = place(3, "Günter Grass-Haus", 53.8712, 10.6858, false);

describe("summarizeWalk", () => {
  it("adds straight-line legs, walking and visit time", () => {
    const summary = summarizeWalk([holstentor, marienkirche, draft]);
    expect(summary.straightLineMeters).toBeGreaterThan(700);
    expect(summary.straightLineMeters).toBeLessThan(900);
    expect(summary.walkingMinutes).toBeGreaterThan(5);
    expect(summary.visitMinutes).toBe(60);
    expect(summary.totalMinutes).toBe(summary.walkingMinutes + 60);
    expect(summary.unpublishedStops).toBe(1);
  });

  it("has no walking time for zero or one stop", () => {
    expect(summarizeWalk([])).toMatchObject({ straightLineMeters: 0, walkingMinutes: 0, totalMinutes: 0 });
    expect(summarizeWalk([holstentor])).toMatchObject({ walkingMinutes: 0, visitMinutes: 20 });
  });
});

describe("moveItem", () => {
  it("moves forward and backward, and ignores invalid moves", () => {
    expect(moveItem([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
    expect(moveItem([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
    expect(moveItem([1, 2], 0, 5)).toEqual([1, 2]);
  });
});

describe("searchPlaces", () => {
  it("is accent-insensitive and skips stops already in the walk", () => {
    expect(searchPlaces([holstentor, marienkirche, draft], "gunter", []).map(({ id }) => id)).toEqual([3]);
    expect(searchPlaces([holstentor, marienkirche, draft], "", [1]).map(({ id }) => id)).toEqual([2, 3]);
  });
});

describe("projectStops", () => {
  it("keeps points inside the box with north up", () => {
    const [a, , c] = projectStops([holstentor, marienkirche, draft], 400, 240);
    for (const point of projectStops([holstentor, marienkirche, draft], 400, 240)) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(400);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(240);
    }
    expect(c!.y).toBeLessThan(a!.y);
  });
});
