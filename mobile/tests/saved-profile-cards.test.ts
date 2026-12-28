import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../src/app/${f}`, import.meta.url), "utf8");

it("Profile shows stat tiles and the menu as white rounded cards", () => {
  const profile = read("profile.tsx");
  expect(profile).toMatch(/metric: \{[^}]*borderRadius: radius\.lg[^}]*backgroundColor: colors\.surface/);
  expect(profile).toMatch(/menu: \{[^}]*borderRadius: radius\.lg[^}]*backgroundColor: colors\.surface/);
});
it("Saved lists sit in a rounded soft card with round icons", () => {
  const saved = read("saved.tsx");
  expect(saved).toMatch(/savedGroup: \{[^}]*borderRadius: radius\.lg[^}]*boxShadow/);
  expect(saved).toMatch(/savedIcon: \{[^}]*borderRadius: radius\.pill/);
});
