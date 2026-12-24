import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const explore = readFileSync(new URL("../src/app/city/[citySlug]/explore.tsx", import.meta.url), "utf8");
const map = readFileSync(new URL("../src/components/NativeCityMap.tsx", import.meta.url), "utf8");

it("shows the places search as a pill and the map with larger rounded corners", () => {
  expect(explore).toMatch(/search: \{[^}]*borderRadius: 26/);
  expect(map).toContain("compactMap: { height: 380, borderRadius: radius.lg }");
  expect(map).toContain("liveMap: { height: 460, borderRadius: radius.lg }");
});
