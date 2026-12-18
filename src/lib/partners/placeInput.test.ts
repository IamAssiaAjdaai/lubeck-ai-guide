import { describe, expect, it } from "vitest";

import { partnerPlaceInput, slugFromName, type PartnerPlaceRecord } from "@/lib/partners/placeInput";

const fields = {
  locale: "en", name: "Café Müßig", category: "eat", environment: "indoor", pricing: "paid", durationMinutes: "30",
  coordinates: "53.8662, 10.6797", shortDescription: "Coffee by the river.", phone: "+49 451 1",
};
const current = {
  slug: "cafe", mustSee: true, tags: [{ slug: "hidden-gem" }], publicationStatus: "published", status: "open",
  practicalInfo: { phone: "+49 451 1" }, practicalInfoVerifiedAt: "2026-01-01",
  localizations: [{ locale: "en", facts: [{ label: "Built", value: "1900" }], visitNotes: "Ring the bell." }],
} as unknown as PartnerPlaceRecord;

describe("partner place input (#488)", () => {
  it("builds a readable slug", () => {
    expect(slugFromName("Café Müßig & Söhne")).toBe("cafe-mussig-sohne");
  });

  it("ignores editorial fields sent by the partner", () => {
    const forged = { ...fields, slug: "x", mustSee: "on", tagSlugs: "a", publicationStatus: "published", facts: "a|b", practicalInfoVerifiedAt: "2026-05-05" };
    expect(partnerPlaceInput(forged, 1, undefined)).toMatchObject({
      cityId: 1, slug: "cafe-mussig", mustSee: false, tagSlugs: [], publicationStatus: "draft",
    });
    const edited = partnerPlaceInput(forged, 1, current);
    expect(edited).toMatchObject({ slug: "cafe", mustSee: true, tagSlugs: ["hidden-gem"], status: "open", practicalInfoVerifiedAt: "2026-01-01" });
    expect(edited.localizations[0]).toMatchObject({ facts: [{ label: "Built", value: "1900" }], visitNotes: "Ring the bell." });
  });

  it("drops the CITYWALK check date when practical details change", () => {
    expect(partnerPlaceInput({ ...fields, phone: "+49 451 2" }, 1, current).practicalInfoVerifiedAt).toBeUndefined();
  });

  it.each(["", "Lübeck", "53.8", "953.8, 10.6", "53.8, 10.6, 1"])("rejects the location %j", (coordinates) => {
    expect(() => partnerPlaceInput({ ...fields, coordinates }, 1, undefined)).toThrow();
  });
});
