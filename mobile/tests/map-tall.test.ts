import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const map = readFileSync(new URL("../src/components/NativeCityMap.tsx", import.meta.url), "utf8");
const explore = readFileSync(new URL("../src/app/city/[citySlug]/explore.tsx", import.meta.url), "utf8");

it("lets the browsing map take most of the screen height", () => {
  expect(map).toContain("tall && tallHeight");
  expect(map).toContain("windowHeight * 0.58");
  expect(explore).toContain("<NativeCityMap citySlug={city.slug} places={visiblePlaces} tall onLocation={setHere} photoPins");
});
