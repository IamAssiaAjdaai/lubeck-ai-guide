import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const card = readFileSync(new URL("../src/components/CityPassCard.tsx", import.meta.url), "utf8");

it("shows the City Pass as a dark card with light text and a light button", () => {
  expect(card).toContain('backgroundColor: "#0E2D5E"');
  expect(card).toContain("style={styles.onDark}");
  expect(card).toContain('tone="secondary"');
});
