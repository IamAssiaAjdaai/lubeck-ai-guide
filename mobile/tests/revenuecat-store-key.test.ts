import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("writes the RevenueCat key names out in full, or a store build has no key and no price", () => {
  const source = readFileSync(new URL("../src/lib/revenueCat.ts", import.meta.url), "utf8");
  expect(source).toContain("process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY");
  expect(source).toContain("process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY");
});
