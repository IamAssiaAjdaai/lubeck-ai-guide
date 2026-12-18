import { describe, expect, it } from "vitest";
import { explorePhotography } from "../src/lib/explorePhotography";
import type { PublicPlaceCard } from "../src/lib/api/contracts";
const place = (slug: string, extra: Partial<PublicPlaceCard> = {}) => ({ slug, media: [], ...extra }) as PublicPlaceCard;

describe("Explore place-specific photography", () => {
  it("uses the matching licensed Holstentor photo with accurate credits", () => {
    const result = explorePhotography("lubeck", place("holstentor"));
    expect(result?.credit?.credit).toContain("Christian Wolf");
    expect(result?.credit?.licenseName).toBe("CC BY-SA 3.0 DE");
    expect(result?.source).toBeTruthy();
  });
  it("does not substitute the landmark for another place or city", () => {
    expect(explorePhotography("hamburg", place("holstentor"))).toBeUndefined();
    expect(explorePhotography("lubeck", place("marienkirche"))?.creditId).toBe("lubeck-marienkirche");
    expect(explorePhotography("lubeck", place("heiligen-geist-hospital"))?.creditId).toBe("lubeck-heiligen-geist-hospital");
  });
  it("does not silently present legacy images lacking source/license records", () => {
    const legacy = { image: "/landmarks/heiligen-geist-hospital.jpg" };
    expect(explorePhotography("lubeck", place("heiligen-geist-hospital", legacy))).toEqual(explorePhotography("lubeck", place("heiligen-geist-hospital")));
    expect(explorePhotography("lubeck", place("marienkirche", { image: "/landmarks/marienkirche.jpg" })))
      .toEqual(explorePhotography("lubeck", place("marienkirche")));
  });
  it("blocks CMS imagery without a frozen manifest while preserving its attribution metadata", () => {
    const attribution = { text: "Photo: Example · CC BY 4.0" };
    const media: PublicPlaceCard["media"] = [{ assetKey: "own-place", mimeType: "image/jpeg", kind: "image", purpose: "card", url: "/api/media/own-place", variants: { thumbnail: "/api/media/thumb", card: "/api/media/own-card", detail: "/api/media/detail", hero: "/api/media/hero" }, attribution }];
    expect(explorePhotography("other-city", place("own-place", { media }))).toBeUndefined();
    expect(media[0].attribution).toBe(attribution);
    expect(explorePhotography("lubeck", place("holstentor", { media }))?.credit?.licenseName).toBe("CC BY-SA 3.0 DE");
  });
});
