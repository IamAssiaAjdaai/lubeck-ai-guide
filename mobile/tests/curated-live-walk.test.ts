import { describe, expect, it } from "vitest";
import { createCuratedProgress } from "@citywalk/traveler-core";
import { buildCuratedLiveInput } from "../src/lib/curatedLiveWalk";

const place = (slug: string, audio = false) => ({
  slug, durationMinutes: 20, coordinates: { lat: 53.87, lng: 10.68 },
  media: audio ? [{ kind: "audio", purpose: "audio", locale: "de" }] : [],
}) as never;

describe("curated live walk", () => {
  const places = [place("a", true), place("b"), place("c")];
  const base = { places, cityName: "Lübeck", locale: "de", nameFor: (p: { slug: string }) => p.slug.toUpperCase() };

  it("keeps only the stops still to walk and counts the rest as done", () => {
    const progress = { ...createCuratedProgress("luebeck", "t", ["a", "b", "c"], 1000), statuses: ["visited", "pending", "pending"] as never };
    const live = buildCuratedLiveInput({ ...base, progress })!;
    expect(live.stops.map(s => s.slug)).toEqual(["b", "c"]);
    expect(live.visitedCount).toBe(1);
    expect(live.totalStops).toBe(3);
    expect(live.journeyId).toBe("published-t");
    expect(live.takeBack).toBe(false);
    expect(live.curatedWalk).toBe(true);
  });

  it("flags exact-locale audio as story ready", () => {
    const live = buildCuratedLiveInput({ ...base, progress: createCuratedProgress("luebeck", "t", ["a", "b"], 1000) })!;
    expect(live.stops.map(s => s.storyReady)).toEqual([true, false]);
  });

  it("returns nothing when no stop is left", () => {
    const progress = { ...createCuratedProgress("luebeck", "t", ["a"], 1000), statuses: ["visited"] as never };
    expect(buildCuratedLiveInput({ ...base, progress })).toBeUndefined();
  });
});
