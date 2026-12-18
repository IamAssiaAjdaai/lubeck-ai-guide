import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import appJson from "../app.json";
import deLocale from "../locales/de.json";
import enLocale from "../locales/en.json";
import { formatLiveWalkDistance, formatLiveWalkDuration } from "../src/lib/liveWalk";
import { formatCount, formatKilometers, formatWalkDistance, formatWalkDuration } from "../src/lib/units";
import { welcomePhotos } from "../src/lib/welcomeCopy";
import { fitLongestWord } from "../src/lib/textFit";
import { softHyphenate } from "../src/lib/softHyphen";

const root = join(__dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const sourceFiles = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry => {
  const path = `${dir}/${entry.name}`;
  return entry.isDirectory() ? sourceFiles(path) : /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
});
// Intl may use a narrow no-break space between number and unit.
const plain = (value: string) => value.replace(/[\u00a0\u202f]/g, " ");

describe("#501 localized units and decimals", () => {
  it("uses a decimal comma and German unit names in German", () => {
    expect(plain(formatKilometers(2400, "de"))).toBe("2,4 km");
    expect(plain(formatWalkDistance(1250, "de"))).toBe("1,3 km");
    expect(plain(formatWalkDistance(620, "de"))).toBe("620 m");
    expect(plain(formatWalkDuration(45, "de"))).toBe("45 Min.");
    expect(plain(formatWalkDuration(90, "de"))).toBe("1 Std. 30 Min.");
    expect(formatCount(1500, "de")).toBe("1.500");
  });

  it("keeps the English decimal point and units", () => {
    expect(plain(formatKilometers(2400, "en"))).toBe("2.4 km");
    expect(plain(formatWalkDistance(1000, "en"))).toBe("1 km");
    expect(plain(formatWalkDuration(45, "en"))).toBe("45 min");
    expect(plain(formatWalkDuration(120, "en"))).toBe("2 hr");
  });

  it("does not show Latin min/h in Arabic", () => {
    expect(formatWalkDuration(45, "ar")).not.toMatch(/min/);
    expect(formatWalkDistance(2200, "ar")).not.toMatch(/km/);
  });

  it("rounds before formatting, so engines that ignore fraction options still show one decimal", () => {
    const original = Intl.NumberFormat;
    // Simulates Hermes on iOS, which printed "2,262 km" for 2262 m.
    const ignoringFractions = function (locale: string, options: Intl.NumberFormatOptions) {
      return new original(locale, { ...options, maximumFractionDigits: 3 });
    } as unknown as typeof Intl.NumberFormat;
    Intl.NumberFormat = ignoringFractions;
    try {
      expect(plain(formatKilometers(2262, "de"))).toBe("2,3 km");
      expect(plain(formatWalkDistance(2262, "en"))).toBe("2.3 km");
    } finally {
      Intl.NumberFormat = original;
    }
  });

  it("guards bad input and keeps metres in every locale", () => {
    expect(plain(formatWalkDistance(Number.NaN, "de"))).toBe("0 m");
    expect(plain(formatWalkDuration(-5, "en"))).toBe("0 min");
    expect(plain(formatKilometers(1609, "en"))).toBe("1.6 km");
  });

  it("passes the walk locale through the live-walk card", () => {
    expect(plain(formatLiveWalkDistance(2200, "de"))).toBe("2,2 km");
    expect(plain(formatLiveWalkDuration(75, "de"))).toBe("1 Std. 15 Min.");
  });

  it("leaves no hand-built kilometre strings in the app", () => {
    for (const file of sourceFiles("src")) {
      if (file === "src/lib/units.ts") continue;
      expect(read(file), file).not.toMatch(/toFixed\(\d\)\}?\s*km|\+ " km"|\+ " min"|\+ " h"/);
    }
  });
});

describe("#501 one logo and no unused city imagery", () => {
  const removed = ["welcome-prague.webp", "welcome-skyline.svg", "home-holstentor.jpg", "home-multicity-approved.webp", "city-hub-lubeck-approved.webp", "citywalk-hero.png"];

  it.each(removed)("removed %s from the bundle and the code", file => {
    expect(existsSync(join(root, "assets/images", file))).toBe(false);
    for (const source of sourceFiles("src")) expect(read(source), source).not.toContain(file);
  });

  it("goes from Welcome straight into the app, without the removed value-story screen", () => {
    expect(existsSync(join(root, "src/app/introduction.tsx"))).toBe(false);
    expect(existsSync(join(root, "assets/images/introduction-sky-wash.svg"))).toBe(false);
    for (const source of sourceFiles("src")) expect(read(source), source).not.toContain('"/introduction"');
  });

  it("uses the pin-and-route mark on the welcome screen", () => {
    expect(read("src/app/welcome.tsx")).toContain("citywalk-mark.svg");
  });

  it("shows only CITYWALK launch-region photographs, opening on Lübeck", () => {
    expect(welcomePhotos.map(photo => photo.city)).toEqual(["Lübeck", "Hamburg", "Düsseldorf"]);
    for (const source of sourceFiles("src")) expect(read(source), source).not.toMatch(/prague/i);
  });

  it("uses one header logo size on every screen", () => {
    const chrome = read("src/components/NativeChrome.tsx");
    expect(chrome).not.toMatch(/hubMark|compactMark/);
    expect(chrome).toContain("mark: BRAND_MARK_SIZE");
    expect(read("src/app/index.tsx")).toContain("brandMark: BRAND_MARK_SIZE");
  });
});

describe("#501 localized iOS permission texts", () => {
  const keys = ["NSLocationWhenInUseUsageDescription", "NSLocationAlwaysAndWhenInUseUsageDescription", "NSLocationAlwaysUsageDescription", "NSMotionUsageDescription", "NSFaceIDUsageDescription"] as const;

  it("declares English and German InfoPlist strings", () => {
    expect(appJson.expo.locales).toEqual({ en: "./locales/en.json", de: "./locales/de.json" });
  });

  it.each(keys)("has a real CITYWALK text for %s in both languages", key => {
    expect(enLocale[key]).toContain("CITYWALK");
    expect(deLocale[key]).toContain("CITYWALK");
    expect(deLocale[key]).not.toBe(enLocale[key]);
    expect(enLocale[key]).not.toContain("$(PRODUCT_NAME)");
    expect(appJson.expo.ios.infoPlist[key]).toBe(enLocale[key]);
  });

  it("keeps the location plugin texts in step with the English strings", () => {
    const location = appJson.expo.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === "expo-location") as [string, Record<string, string>];
    expect(location[1].locationWhenInUsePermission).toBe(enLocale.NSLocationWhenInUseUsageDescription);
    expect(location[1].locationAlwaysAndWhenInUsePermission).toBe(enLocale.NSLocationAlwaysAndWhenInUseUsageDescription);
  });
});

describe("#501 large titles never break inside a word", () => {
  it("keeps the font when the longest word already fits", () => {
    expect(fitLongestWord("Mehr als nur Orte", { availableWidth: 354, fontSize: 36, lineHeight: 40 })).toEqual({ fontSize: 36, lineHeight: 40 });
  });

  it("shrinks a German title so Sehenswürdigkeiten fits one line", () => {
    const fit = fitLongestWord("Mehr als nur\nSehenswürdigkeiten", { availableWidth: 354, fontSize: 36, lineHeight: 40 });
    expect(fit.fontSize).toBeLessThan(36);
    expect(18 * 0.62 * fit.fontSize).toBeLessThanOrEqual(354);
    expect(fit.lineHeight).toBe(Math.round(fit.fontSize * (40 / 36)));
  });

  it("accounts for the system text size", () => {
    const fit = fitLongestWord("Sehenswürdigkeiten", { availableWidth: 354, fontSize: 24, lineHeight: 32, fontScale: 3.571 });
    expect(18 * 0.62 * fit.fontSize * 3.571).toBeLessThanOrEqual(354);
  });

  it("ignores empty text and zero width", () => {
    expect(fitLongestWord("", { availableWidth: 354, fontSize: 30, lineHeight: 38 })).toEqual({ fontSize: 30, lineHeight: 38 });
    expect(fitLongestWord("Wort", { availableWidth: 0, fontSize: 30, lineHeight: 38 })).toEqual({ fontSize: 30, lineHeight: 38 });
  });
});

describe("#501 soft hyphens for long German words at large text", () => {
  const SHY = "\u00AD";

  it("adds soft hyphens to known German words only at large text sizes", () => {
    expect(softHyphenate("Dieser Inhalt ist vorübergehend nicht verfügbar.", "de", 3.5)).toBe(`Dieser Inhalt ist vorüber${SHY}gehend nicht verfügbar.`);
    expect(softHyphenate("Mehr als nur Sehenswürdigkeiten", "de", 2)).toBe(`Mehr als nur Sehens${SHY}würdig${SHY}keiten`);
  });

  it("leaves normal text sizes, other languages and unknown words untouched", () => {
    expect(softHyphenate("vorübergehend", "de", 1)).toBe("vorübergehend");
    expect(softHyphenate("vorübergehend", "en", 3.5)).toBe("vorübergehend");
    expect(softHyphenate("Donaudampfschifffahrt", "de", 3.5)).toBe("Donaudampfschifffahrt");
  });

  it("never changes the visible letters of a word", () => {
    const text = "Nutzungsbedingungen, Wiederherstellung und Öffnungszeiten";
    expect(softHyphenate(text, "de", 3.5).replaceAll(SHY, "")).toBe(text);
  });
});
