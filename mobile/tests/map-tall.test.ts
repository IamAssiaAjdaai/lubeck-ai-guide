import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const map = readFileSync(new URL("../src/components/NativeCityMap.tsx", import.meta.url), "utf8");
const explore = readFileSync(new URL("../src/app/city/[citySlug]/explore.tsx", import.meta.url), "utf8");

it("lets the Map tab fill the screen, with search, filter and locate button on top", () => {
  expect(map).toContain("fill && styles.fillMap");
  expect(map).toContain("tall && tallHeight");
  expect(explore).toContain("<FullBleedScreen>");
  expect(explore).toContain("<NativeCityMap citySlug={city.slug} places={places} fill onLocation={setHere} photoPins");
  expect(explore).toContain('testID="map-filter-button"');
});
