import illustrationManifest from "../src/lib/lubeckPlaceIllustrationManifest.json";
import manifest from "../src/lib/lubeckPlacePhotoManifest.json";
import { approvedLubeckPlaceArtwork, placeIllustrationLabel } from "../src/lib/lubeckPlaceArtwork";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { explorePhotography } from "../src/lib/explorePhotography";
import type { PublicPlaceCard } from "../src/lib/api/contracts";
import { describe, expect, it } from "vitest";
import type { PublicMedia } from "../src/lib/api/contracts";
import { selectPrimaryImageMedia, selectImageUrl, selectExactLocaleAudio } from "../src/lib/releasePhotography";
import { selectExactLocaleAudio as originalAudio } from "../src/lib/api/media";

const root = fileURLToPath(new URL("../../", import.meta.url));
const mobile = resolve(root, "mobile");
const quarantined = ["home-holstentor.jpg", "home-multicity-approved.webp", "city-hub-lubeck-approved.webp", "citywalk-hero.png"];
const quarantinedHashes = new Set(["078d8d067bb6cd053c40c9a16092512838d893ee92af26ca2ad52487ab48294b", "22257df1777b146f93c6a4bd6a79fa1e8960630263822ec9a01dd13c4a0a75e3", "4d7169e2797941e998b4199339277eebe6744bec163c5edb885a256102ed8f96", "5910cc59d4219839ed947ce8e1b799027ee6d399a74d3dad2faed50b8286c429", "698969eb8cbc392a9640131c0030373c2e1e37326895f9e72ce04b8f7ec2f45c", "6d9d8bc2d18f62cdc023ae9ffc36cda503ff92023017aba33b7dd88458530011", "ae476b3fe282d6b1eaba0b99afbf46001ba32c04a17d650377bb24d5e7ef6ba7", "c0674ba03232a8047fa11631af3a5362e347fcdc1a6e9401f03083fbf44494fc"]);
// Superseded Coming Soon photographs lack an original source and license.
quarantinedHashes.add("012cbc7b58db25685d27f26dcae617f67a254f4e9e99cf20e3bfa2d396890714");
quarantinedHashes.add("c3c3b6c30354718dc8c2ca15ef0e79cfe34b2af9b62c16ce6f12a174e66a2b22");
quarantinedHashes.add("b1cf7618fc1786654e2e42497f6e7431c20cee3509c611c11d2dc1be5b07b3ae");
const legacy = ["holstentor", "marienkirche", "rathaus", "heiligen-geist-hospital", "buddenbrookhaus"];
const media: PublicMedia = { assetKey: "published-but-not-release-cleared", kind: "image", purpose: "hero", mimeType: "image/jpeg", url: "/api/media/published", variants: { thumbnail: "/api/media/thumb", card: "/api/media/card", detail: "/api/media/detail", hero: "/api/media/hero" }, attribution: { text: "Christian Wolf · CC BY-SA 3.0 DE", creator: "Christian Wolf" } };

describe("release image rights fail closed until an approved hashed manifest exists", () => {
  it.each([
    ["regensburg", "e208075e2840c31638cc60cbcf9ce8c5bcacfff206b3e6c04c37f6c69ae0c44c"],
    ["heidelberg", "ad7fb0355d81cef1f7beab3c5e49076f6ca69a999b6d0e56629a40c00a405e40"],
    ["bremen", "3640d2ffce4d8c609bafee3237e33ee3687b27d597cdf815182aec05c0dc1643"],
  ])("retains the owner-approved %s source bytes", (city, approvedHash) => {
    const bytes = readFileSync(resolve(mobile, `assets/images/home-${city}.jpg`));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(approvedHash);
  });
  it("retains the byte-verified YuTrofimov thumbnail used by the Nürnberg card", () => {
    const bytes = readFileSync(resolve(mobile, "assets/images/home-nuernberg.jpg"));
    expect(createHash("sha256").update(bytes).digest("hex"))
      .toBe("b90bae5a2e6ff54aecdc1b1473a5c055a9895a203ff8574dbcaee933970cdf14");
  });
  it.each(["hero", "card", "gallery", "thumbnail"] as const)("blocks CMS %s even when published with familiar credit text", purpose => {
    const candidate = { ...media, purpose };
    expect(selectPrimaryImageMedia([candidate])).toBeUndefined();
    expect(candidate.attribution).toBe(media.attribution);
  });
  it.each(["thumbnail", "card", "detail", "hero"] as const)("blocks CMS, cached and legacy %s URLs rather than treating publication as permission", use => {
    expect(selectImageUrl(media, undefined, undefined, use)).toBeUndefined();
    for (const slug of legacy) {
      const url = `/landmarks/${slug}.jpg`;
      expect(selectImageUrl(undefined, url, { thumbnail: url, card: url, detail: url, hero: url }, use)).toBeUndefined();
    }
  });
  it("leaves exact-locale audio selection and API media metadata untouched", () => {
    expect(selectExactLocaleAudio).toBe(originalAudio);
    const audio = { ...media, assetKey: "audio", kind: "audio" as const, purpose: "audio" as const, locale: "en", url: "/api/media/audio", mimeType: "audio/mpeg" };
    expect(selectExactLocaleAudio([media, audio], "en")).toBe(audio);
    expect(selectExactLocaleAudio([media, audio], "de")).toBeUndefined();
  });
  it("keeps unverified rasters in history but removes every mobile static import/reference", () => {
    const files = readdirSync(resolve(mobile, "src"), { recursive: true }).filter((p): p is string => typeof p === "string" && /\.tsx?$/.test(p));
    for (const file of files) {
      const source = readFileSync(resolve(mobile, "src", file), "utf8");
      for (const name of quarantined) expect(source, `${file} references ${name}`).not.toContain(name);
      for (const match of source.matchAll(/["']([^"']+\.(?:png|jpe?g|webp|svg))["']/g)) {
        if (!match[1].startsWith(".")) continue;
        const path = resolve(dirname(resolve(mobile, "src", file)), match[1]);
        const hash = createHash("sha256").update(readFileSync(path)).digest("hex");
        expect(quarantinedHashes.has(hash), `${file} imports quarantined bytes via ${match[1]}`).toBe(false);
      }
      // Every image-selection consumer must pass the release gate, not the generic DTO helper.
      if (file !== "lib/releasePhotography.ts" && /selectPrimaryImageMedia|selectImageUrl/.test(source)) {
        expect(source, file).not.toMatch(/from ["'][^"']*api\/media["']/);
      }
    }
  });
  it("quarantines unsafe source-archive files while retaining verified photo imports", () => {
    const rules = readFileSync(resolve(root, ".easignore"), "utf8");
    expect(rules.split("\n")).toContain("/public/landmarks/**");
    expect(rules.split("\n")).toContain("/public/images/citywalk-hero.png");
    for (const name of quarantined) expect(rules.split("\n")).toContain(`/mobile/assets/images/${name}`);
    const home = readFileSync(resolve(mobile, "src/app/index.tsx"), "utf8");
    expect(home).toContain('case "lubeck": return selectionLubeck');
    expect(home).toContain('introduction-holstentor.jpg');
    expect(home).toContain('<CityPhotoCredits cityName={cityName} photo={selectionCredit} />');
    expect(home).not.toContain('citywalkApi.resolveUrl');
    const itinerary = readFileSync(resolve(mobile, "src/components/V2Presentation.tsx"), "utf8");
    expect(itinerary).toContain('cityHubBundledPhoto(citySlug, place.slug)');
    expect(itinerary).toContain('<PlacePhotoCredit credit={photo.credit} />');
    expect(itinerary).not.toContain('place.image');
  });
  it("pins both WebP variants and rejects unapproved photos, remote media and mismatched identities", () => {
    const source = readFileSync(resolve(root, "src/data/places.ts"), "utf8");
    const list = source.match(/export const LUBECK_PLACE_SLUGS = \[([\s\S]*?)\] as const/)![1];
    const slugs = [...list.matchAll(/"([^"]+)"/g)].map(match => match[1]);
    expect(slugs).toHaveLength(25);
    expect(createHash("sha256").update(readFileSync(resolve(mobile, "assets/images/introduction-holstentor.jpg"))).digest("hex"))
      .toBe("fb949c64783b0c8ec5048c71c7bed7671c4e40f7dc4d1df5d1e852f984aece83");
    expect(approvedLubeckPlaceArtwork("lubeck", "luebecker-dom")?.contentPosition).toBe("top");
    expect(manifest).toHaveLength(18);
    expect(illustrationManifest).toHaveLength(6);
    const symbolic = ["fangfrisch", "restaurant-vai", "brauberger-zu-luebeck", "zaubertheater-luebeck", "final-escape-luebeck", "kolk-17"];
    for (const slug of slugs) {
      const fixture = { slug, media: [media], category: "see", coordinates: { lat: 0, lng: 0 }, durationMinutes: 10, requestedLocale: "en", resolvedLocale: "en", didFallback: false, content: { name: slug, shortDescription: "Test fixture" } } satisfies PublicPlaceCard;
      expect(explorePhotography("berlin", fixture)).toBeUndefined();
      const card = explorePhotography("lubeck", fixture);
      expect(card?.source).toBeTruthy();
      expect(card?.uri).toBeUndefined();
      if (symbolic.includes(slug)) {
        expect(card).toMatchObject({ illustration: true });
        expect(card?.creditId).toBeUndefined();
      }
    }
    expect(new Set([...manifest.map(row => row.slug), ...illustrationManifest.map(row => row.slug), "holstentor"])).toEqual(new Set(slugs));
    for (const approved of [...manifest, ...illustrationManifest]) {
      const art = approvedLubeckPlaceArtwork("lubeck", approved.slug);
      if ("license" in approved) {
        expect(art?.creditId).toBe(`lubeck-${approved.slug}`);
        expect(approved.creator).toBeTruthy();
        expect(approved.source).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
        expect(approved.license).toMatch(/^https:\/\/creativecommons\.org\/licenses\//);
      } else {
        expect(art?.illustration).toBe(true);
        expect(approved.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
      }
      expect(art?.card).not.toBe(art?.detail);
      for (const size of ["card", "detail"] as const) {
        const bytes = readFileSync(resolve(mobile, `assets/images/lubeck-places/${approved.slug}-${size}.webp`));
        expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(approved.sha256[size]);
      }
    }
    for (const locale of ["en", "de", "da", "es", "nl", "sv", "ar"] as const) {
      expect(placeIllustrationLabel(locale)).toBeTruthy();
    }
  });
});
