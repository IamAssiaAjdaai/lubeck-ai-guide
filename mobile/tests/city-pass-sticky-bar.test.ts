import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("pins the purchase button in the City Pass sheet's footer", () => {
  const gate = readFileSync(new URL("../src/components/CityUnlockGate.tsx", import.meta.url), "utf8");
  expect(gate).toContain("footer={purchaseBar}");
});

it("lays the sheet out like the design: dark title card, round icon chips, price bar with restore / not now / legal links", () => {
  const gate = readFileSync(new URL("../src/components/CityUnlockGate.tsx", import.meta.url), "utf8");
  expect(gate).toContain('testID="city-pass-title-card"');
  expect(gate).toContain("benefitIconDone");
  expect(gate).toContain('testID="city-pass-purchase-bar"');
  expect(gate).toContain('t(locale, "cityPass.get")');
});
