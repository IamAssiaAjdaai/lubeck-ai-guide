// @vitest-environment node
import { describe, expect, it } from "vitest";

import nextConfig from "../next.config";

describe("page security headers", () => {
  it("covers pages but leaves API and listening routes to their own headers", async () => {
    const [rule] = await nextConfig.headers!();
    const source = new RegExp(`^${rule.source}$`);

    for (const path of ["/", "/en", "/admin/places", "/partner/login"]) expect(source.test(path)).toBe(true);
    for (const path of ["/api/health", "/listen/lubeck/holstentor"]) expect(source.test(path)).toBe(false);

    expect(rule.headers.map((header) => header.key)).toEqual([
      "Content-Security-Policy",
      "X-Frame-Options",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Strict-Transport-Security",
    ]);
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
