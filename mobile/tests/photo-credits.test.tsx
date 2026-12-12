// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ locale: "en" as "en" | "de" | "es" | "nl" | "da" | "sv" | "ar", image: undefined as string | undefined, navigate: vi.fn() }));
vi.mock("expo-router", () => ({ router: { navigate: state.navigate }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ image: state.image }) }));
vi.mock("react-native", () => ({ Linking: { openURL: vi.fn(async () => {}) }, StyleSheet: { create: (s: unknown) => s, hairlineWidth: 1 }, View: ({ children, testID }: React.PropsWithChildren<{ testID?: string }>) => <div data-testid={testID}>{children}</div> }));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: state.locale, direction: state.locale === "ar" ? "rtl" : "ltr" }) }));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: () => null }));
vi.mock("../src/lib/analyticsConsent", () => ({ getNativeAnalyticsConsent: vi.fn(async () => "unset"), setNativeAnalyticsConsent: vi.fn() }));
vi.mock("../src/lib/marketingAttribution", () => ({ clearNativeMarketingAttribution: vi.fn() }));
vi.mock("../src/components/ui", () => ({
  Screen: ({ children }: React.PropsWithChildren) => <main>{children}</main>,
  AppText: ({ children, accessibilityRole }: React.PropsWithChildren<{ accessibilityRole?: string }>) => accessibilityRole === "header" ? <h2>{children}</h2> : <p>{children}</p>,
  PressableSurface: ({ children, accessibilityLabel, onPress }: React.PropsWithChildren<{ accessibilityLabel: string; onPress(): void }>) => <button aria-label={accessibilityLabel} onClick={onPress}>{children}</button>,
  PrimaryButton: ({ label }: { label: string }) => <button>{label}</button>,
  StatusMessage: ({ children }: React.PropsWithChildren) => <div role="alert">{children}</div>,
}));
import { Linking } from "react-native";
import LegalScreen from "../src/app/legal";
import PhotoCreditsScreen from "../src/app/photo-credits";
import { photoCreditEntries, photoCreditsCopy, photoCreditUsage } from "../src/lib/photoCredits";
import { welcomePhotos } from "../src/lib/welcomeCopy";
import { lubeckSeasonalPhoto } from "../src/lib/lubeckSeasonalPhotography";
afterEach(() => { cleanup(); state.locale = "en"; state.image = undefined; vi.clearAllMocks(); });
describe("guest photo credits", () => {
  it("retains every verified bundled source, exact license, creator, title, asset and bilingual modification record", () => {
    expect(photoCreditEntries).toHaveLength(welcomePhotos.length + 4 + 18 + 5);
    for (const photo of welcomePhotos) {
      const entry = photoCreditEntries.find(entry => entry.id === photo.id)!;
      expect(entry).toMatchObject({ source: photo.source, license: photo.license, licenseName: photo.licenseName });
      for (const field of [entry.creator, entry.title, entry.assets, entry.en, entry.de]) expect(field.length).toBeGreaterThan(0);
      expect(new URL(entry.source).protocol).toBe("https:"); expect(new URL(entry.license).protocol).toBe("https:");
    }
    expect(photoCreditEntries.find(entry => entry.id === "lubeck")?.licenseName).toBe("CC BY-SA 3.0 DE");
  });
  it("lists the five seasonal Lübeck photos with creator, license link and a modification notice", () => {
    const seasonal = photoCreditEntries.filter(entry => entry.id.startsWith("lubeck-seasonal-"));
    expect(seasonal).toHaveLength(5);
    for (const entry of seasonal) {
      expect(entry.creator.length).toBeGreaterThan(0);
      expect(new URL(entry.source).hostname).toBe("commons.wikimedia.org");
      expect(new URL(entry.license).hostname).toBe("creativecommons.org");
      expect(entry.en).toContain("Resized");
      if (entry.licenseName.startsWith("CC BY-SA")) expect(entry.en).toContain("same license");
      for (const locale of ["en", "de", "da", "es", "nl", "sv", "ar"] as const) expect(photoCreditUsage(entry, locale).trim().length).toBeGreaterThan(0);
    }
    expect(lubeckSeasonalPhoto("hafengluehen", "ar")?.attribution.text).toContain("مقصوصة ومصغّرة الحجم");
  });
  it("credits the verified Nürnberg thumbnail and provides its source and license links", () => {
    state.image = "nuernberg";
    render(<PhotoCreditsScreen />);
    expect(screen.getAllByRole("heading")[1].textContent).toContain("Nuremberg, view from Sinwell Tower 2012.06.16");
    expect(screen.getByText("Creator: YuTrofimov")).toBeTruthy();
    expect(screen.getByText(/1280 × 588/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nürnberg: Original source" }));
    expect(Linking.openURL).toHaveBeenLastCalledWith("https://commons.wikimedia.org/wiki/File:Nuremberg,_view_from_Sinwell_Tower_2012.06.16_-_panoramio.jpg");
    fireEvent.click(screen.getByRole("button", { name: "Nürnberg: License · CC BY 3.0" }));
    expect(Linking.openURL).toHaveBeenLastCalledWith("https://creativecommons.org/licenses/by/3.0/");
  });
  it.each([
    ["regensburg", "Regensburg", "Sharhues", "Public domain (worldwide dedication)", "https://commons.wikimedia.org/wiki/File:Regensburg-steinerne-Bruecke.jpg", "https://commons.wikimedia.org/wiki/File:Regensburg-steinerne-Bruecke.jpg#Licensing"],
    ["heidelberg", "Heidelberg", "R. J. Mathar", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Old_town_of_Heidelberg,_Castle_and_Old_Bridge_2.jpg", "https://creativecommons.org/licenses/by-sa/4.0/"],
    ["bremen", "Bremen", "Danny Busch", "CC0 1.0", "https://commons.wikimedia.org/wiki/File:Marketplace_and_Townhall,_Bremen,_Germany.jpg", "https://creativecommons.org/publicdomain/zero/1.0/"],
  ])("exposes the approved %s attribution to guests", (id, city, creator, licenseName, source, license) => {
    state.image = id;
    render(<PhotoCreditsScreen />);
    expect(screen.getAllByRole("heading")[1].textContent).toContain(city);
    const credit = within(screen.getByTestId(`photo-credit-${id}`));
    expect(credit.getByText(`Creator: ${creator}`)).toBeTruthy();
    expect(credit.getByText(/Original file retained; resized and cropped for display/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: `${city}: Original source` }));
    expect(Linking.openURL).toHaveBeenLastCalledWith(source);
    fireEvent.click(screen.getByRole("button", { name: `${city}: License · ${licenseName}` }));
    expect(Linking.openURL).toHaveBeenLastCalledWith(license);
  });
  it.each(["en", "de", "es", "nl", "da", "sv", "ar"] as const)("provides complete credit copy and modification notices for %s", locale => {
    for (const label of Object.values(photoCreditsCopy(locale))) expect(label.trim().length).toBeGreaterThan(0);
    for (const entry of photoCreditEntries) expect(photoCreditUsage(entry, locale).trim().length).toBeGreaterThan(0);
    if (locale !== "en") expect(photoCreditsCopy(locale).description).not.toBe(photoCreditsCopy("en").description);
  });
  it.each(["en", "de", "es", "nl", "da", "sv", "ar"] as const)("renders credits without authentication in %s and puts the requested image first", locale => {
    state.locale = locale; state.image = "lubeck";
    render(<PhotoCreditsScreen />);
    expect(screen.getAllByRole("heading")[0].textContent).toBe(photoCreditsCopy(locale).title);
    expect(screen.getAllByRole("heading")[1].textContent).toContain("Holstentor");
    expect(screen.getByText(`${photoCreditsCopy(locale).usage}: ${photoCreditUsage(photoCreditEntries.find(entry => entry.id === "lubeck")!, locale)}`)).toBeTruthy();
    expect(screen.getByText("https://creativecommons.org/licenses/by-sa/3.0/de/")).toBeTruthy();
    expect(screen.getByText(/Christian Wolf \(www.c-w-design.de\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: `Lübeck: ${photoCreditsCopy(locale).license} · CC BY-SA 3.0 DE` }));
    expect(Linking.openURL).toHaveBeenCalledWith("https://creativecommons.org/licenses/by-sa/3.0/de/");
  });
  it("shows a recoverable failure when the source link cannot open", async () => {
    vi.mocked(Linking.openURL).mockRejectedValueOnce(new Error("offline")); render(<PhotoCreditsScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Lübeck: Original source" }));
    expect((await screen.findByRole("alert")).textContent).toBe(photoCreditsCopy("en").failed);
    fireEvent.click(screen.getByRole("button", { name: "Lübeck: License · CC BY-SA 3.0 DE" }));
    expect(Linking.openURL).toHaveBeenLastCalledWith("https://creativecommons.org/licenses/by-sa/3.0/de/");
  });
  it.each(["en", "de", "es", "nl", "da", "sv", "ar"] as const)("opens the central catalog from guest Legal & Information in %s", locale => {
    state.locale = locale;
    render(<LegalScreen />);
    fireEvent.click(screen.getByRole("button", { name: photoCreditsCopy(locale).title }));
    expect(state.navigate).toHaveBeenCalledExactlyOnceWith("/photo-credits");
    expect(screen.getByText(photoCreditsCopy(locale).legalTitle)).toBeTruthy();
  });

});
