import { describe, expect, it } from "vitest";

import { validatePartnerInput } from "@/lib/partners/validation";
import { readPublicPartner } from "../../../packages/traveler-core/src/partner";

const form = { cityId: "1", slug: "behnhaus", type: "museum", name: " Behnhaus ", logoMediaAssetId: "", address: "", phone: "", website: "", openingHours: "", openingHoursNote: "" };

describe("partner input", () => {
  it("normalizes a minimal form and ignores client-sent state", () => {
    expect(validatePartnerInput({ ...form, publicationStatus: "published", publishedProfile: {}, endedAt: null })).toEqual({
      cityId: 1, slug: "behnhaus", type: "museum", name: "Behnhaus", logoMediaAssetId: null, contact: null,
    });
  });
  it.each([
    { type: "cafe" }, { name: " " }, { name: "x".repeat(121) }, { slug: "Not Valid" }, { cityId: "0" },
    { logoMediaAssetId: "-1" }, { website: "javascript:alert(1)" }, { phone: "call me" }, { openingHours: "always" },
  ])("rejects %o", (change) => {
    expect(() => validatePartnerInput({ ...form, ...change })).toThrow();
  });
});

describe("public partner payload", () => {
  const partner = { slug: "behnhaus", type: "museum", name: "Behnhaus", logo: { url: "/api/media/x", width: 10, height: 5 }, contact: { phone: "+49 451 1" } };
  it("keeps known fields only", () => {
    expect(readPublicPartner({ ...partner, endedAt: "x", contact: { ...partner.contact, admissionPrice: "€8" } })).toEqual(partner);
  });
  it.each([undefined, null, "x", { ...partner, type: "cafe" }, { ...partner, name: "" }])("drops %o", (value) => {
    expect(readPublicPartner(value)).toBeUndefined();
  });
  it.each(["//evil.example/x", "javascript:alert(1)", "http://plain.example/x"])("drops the logo %s but keeps the partner", (url) => {
    expect(readPublicPartner({ ...partner, logo: { url } })).toEqual({ ...partner, logo: undefined });
  });
});
