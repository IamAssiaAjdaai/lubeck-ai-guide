import { describe, expect, it } from "vitest";
import { isLubeckCityPassStoreProduct } from "@citywalk/traveler-core";

describe("Lübeck City Pass store products", () => {
  it("accepts the iOS v2 id and the original Android id, with or without a Google base plan", () => {
    expect(isLubeckCityPassStoreProduct("com.citywalk.lubeck.pass72h.v2")).toBe(true);
    expect(isLubeckCityPassStoreProduct("com.citywalk.lubeck.pass72h")).toBe(true);
    expect(isLubeckCityPassStoreProduct("com.citywalk.lubeck.pass72h:prepaid-3d")).toBe(true);
  });

  it("rejects other products", () => {
    expect(isLubeckCityPassStoreProduct("com.citywalk.premium.monthly")).toBe(false);
    expect(isLubeckCityPassStoreProduct("com.citywalk.lubeck.pass72h.v3")).toBe(false);
  });
});
