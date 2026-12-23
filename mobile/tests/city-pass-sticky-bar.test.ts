import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("pins the purchase button in the City Pass sheet's footer", () => {
  const gate = readFileSync(new URL("../src/components/CityUnlockGate.tsx", import.meta.url), "utf8");
  expect(gate).toContain("footer={purchaseBar}");
});
