import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const guide = readFileSync(new URL("../src/app/city/[citySlug]/guide/[placeSlug].tsx", import.meta.url), "utf8");

it("shows the Guide input as a floating pill and the suggestions as soft chips", () => {
  expect(guide).toMatch(/composer: \{[^}]*borderRadius: 32[^}]*boxShadow/);
  expect(guide).not.toMatch(/composer: \{[^}]*borderTopWidth/);
  expect(guide).toMatch(/suggestionChip: \{\s*backgroundColor: colors\.primarySoft/);
  expect(guide).toMatch(/assistantBubble: \{[^}]*boxShadow/);
});
