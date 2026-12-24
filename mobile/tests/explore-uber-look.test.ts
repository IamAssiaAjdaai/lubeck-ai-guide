import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const hub = readFileSync(new URL("../src/app/city/[citySlug]/index.tsx", import.meta.url), "utf8");
const header = readFileSync(new URL("../src/components/CityHubHeader.tsx", import.meta.url), "utf8");

describe("Explore reference look", () => {
  it("has a city pill and a large title instead of the photo hero", () => {
    expect(hub).toContain("<CityHubHeader");
    expect(hub).not.toContain("<CityHubHero");
    expect(header).toContain('testID="city-hub-header"');
    expect(header).toContain('href="/?section=cities"');
  });
  it("puts a short plan chip inside the search pill and keeps the full label for screen readers", () => {
    expect(hub).toContain('testID="city-hub-plan-chip"');
    expect(hub).toContain("accessibilityLabel={t.build}");
  });
  it("has four round shortcuts including Walks, and a Suggested walks link", () => {
    expect(hub).toContain("walksLabel");
    expect(hub).toContain('testID="city-hub-suggested-link"');
    expect(hub).toContain('pathname: "/city/[citySlug]/routes"');
  });
});
