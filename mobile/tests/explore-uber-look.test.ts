import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const hub = readFileSync(new URL("../src/app/city/[citySlug]/index.tsx", import.meta.url), "utf8");
const header = readFileSync(new URL("../src/components/CityHubHeader.tsx", import.meta.url), "utf8");

describe("Explore reference look", () => {
  it("has a city pill and a large title over the chosen city's photo", () => {
    expect(hub).toContain("<CityHubHeader");
    expect(hub).not.toContain("<CityHubHero");
    expect(header).toContain('testID="city-hub-header"');
    expect(header).toContain('href="/?section=cities"');
  });
  it("puts a short plan chip inside the search pill and keeps the full label for screen readers", () => {
    expect(hub).toContain('testID="city-hub-plan-chip"');
    expect(hub).toContain("accessibilityLabel={t.build}");
  });
  it("has four round shortcuts including Walks, with no arrow on the Suggested walks heading", () => {
    expect(hub).toContain("walksLabel");
    expect(hub).not.toContain('testID="city-hub-suggested-link"');
    expect(hub).toContain('pathname: "/city/[citySlug]/routes"');
  });
  it("drops the logo bar on the hub and shows a trailing 'more walks coming' card", () => {
    expect(header).toContain("<LocaleSelector");
    expect(hub).toContain('testID="city-hub-more-walks"');
  });
});

describe("Explore round 3", () => {
  it("moves the walk photo credit under About, shows places as a swipeable row, and drops List/Map", () => {
    expect(hub).toContain('testID="city-hub-photo-credits"');
    expect(hub).not.toContain("styles.tourPhotoCredit");
    expect(hub).toContain('testID="city-hub-places-carousel"');
    expect(hub).not.toContain("setMapVisible");
  });
});
