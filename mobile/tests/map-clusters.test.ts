import { describe, expect, it } from "vitest";
import { clusterPins } from "../src/lib/mapClusters";
const at = (slug: string, lat: number, lng: number) => ({ slug, coordinates: { lat, lng } });
describe("clusterPins", () => {
  const near = [at("a", 53.8655, 10.6866), at("b", 53.8656, 10.6867), at("far", 53.90, 10.75)];
  it("groups close places at a low zoom and splits them when zoomed in", () => {
    expect(clusterPins(near, 12).map(c => c.items.length).sort()).toEqual([1, 2]);
    expect(clusterPins(near, 19).map(c => c.items.length)).toEqual([1, 1, 1]);
  });
  it("keeps every place exactly once and puts the cluster at the centre", () => {
    const groups = clusterPins(near, 12);
    expect(groups.flatMap(c => c.items.map(i => i.slug)).sort()).toEqual(["a", "b", "far"]);
    const pair = groups.find(c => c.items.length === 2)!;
    expect(pair.lat).toBeCloseTo(53.86555, 5);
  });
});
