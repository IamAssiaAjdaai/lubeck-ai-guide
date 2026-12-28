import { describe, expect, it } from "vitest";
import { createCuratedProgress, markCuratedStop, setCuratedExecutionState } from "@citywalk/traveler-core";
import { loadActiveCuratedWalk, pickActiveCuratedWalk } from "../src/lib/activeCuratedWalk";
import { activeWalkBarCopy } from "../src/lib/activeWalkBarCopy";
import { CURATED_PROGRESS_STORAGE_PREFIX } from "../src/lib/curatedProgressStorage";

const base = createCuratedProgress("luebeck", "old-town", ["a", "b", "c"], 1000);
describe("active curated walk", () => {
  it("picks a running walk and points at the next pending stop", () => {
    const moved = markCuratedStop(base, 0, "visited", 2000);
    expect(pickActiveCuratedWalk([moved])).toMatchObject({ citySlug: "luebeck", tourSlug: "old-town", index: 1 });
  });
  it("ignores paused, ended and finished walks", () => {
    const finished = ["a", "b", "c"].reduce((p, _, i) => markCuratedStop(p, i, "visited", 3000 + i), base);
    expect(pickActiveCuratedWalk([setCuratedExecutionState(base, "paused", 2000), setCuratedExecutionState(base, "ended", 2000), finished, undefined])).toBeUndefined();
  });
  it("prefers the most recently updated walk", () => {
    const other = createCuratedProgress("luebeck", "harbour", ["x", "y"], 5000);
    expect(pickActiveCuratedWalk([base, other])?.tourSlug).toBe("harbour");
  });
  it("loads only curated progress keys and skips bad records", async () => {
    const data = new Map<string, string>([[`${CURATED_PROGRESS_STORAGE_PREFIX}luebeck:old-town`, JSON.stringify(base)], [`${CURATED_PROGRESS_STORAGE_PREFIX}luebeck:bad`, "{"], ["other", "1"]]);
    const walk = await loadActiveCuratedWalk({ getAllKeys: async () => [...data.keys()], getItem: async key => data.get(key) ?? null });
    expect(walk).toMatchObject({ tourSlug: "old-town", index: 0 });
  });
  it("has copy for every locale", () => {
    for (const copy of Object.values(activeWalkBarCopy)) { expect(copy.stop).toContain("{n}"); expect(copy.pause.length).toBeGreaterThan(0); }
  });
});
