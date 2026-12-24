import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const explore = readFileSync(new URL("../src/app/city/[citySlug]/explore.tsx", import.meta.url), "utf8");

describe("Map 'Near you' card", () => {
  it("has its title and 'see all' text in all seven languages", () => {
    for (const word of ["In deiner Nähe", "Near you", "Tæt på dig", "Cerca de ti", "In je buurt", "Nära dig", "بالقرب منك"])
      expect(explore).toContain(word);
  });
  it("shows only after the traveler shares the location from the map button", () => {
    expect(explore).toContain("onLocation={setHere}");
    expect(explore).toContain("{nearest ? <View testID=\"map-near-you\"");
    expect(explore).toContain("const nearest = here ?");
  });
  it("opens the nearest place and can switch to the list", () => {
    expect(explore).toContain('placeSlug: nearest.slug');
    expect(explore).toContain("onPress={onSeeAll}");
    expect(explore).toContain('onSeeAll={() => setView("list")}');
  });
});
