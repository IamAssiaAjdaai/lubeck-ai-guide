// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ locale: "en", os: "ios", openURL: vi.fn(async () => undefined) }));
vi.mock("react-native", () => ({
  Platform: { get OS() { return state.os; } },
  Linking: { openURL: state.openURL },
  StyleSheet: { create: (s: unknown) => s, flatten: (s: unknown) => s, hairlineWidth: 1 },
  View: ({ children, testID, accessibilityLabel }: React.PropsWithChildren<{ testID?: string; accessibilityLabel?: string }>) => <div data-testid={testID} aria-label={accessibilityLabel}>{children}</div>,
}));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: state.locale, direction: state.locale === "ar" ? "rtl" : "ltr" }) }));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: ({ ios }: { ios: string }) => <i data-icon={ios} /> }));
vi.mock("../src/components/ui", () => ({
  AppText: ({ children, testID }: React.PropsWithChildren<{ testID?: string }>) => <span data-testid={testID}>{children}</span>,
  SectionTitle: ({ children }: React.PropsWithChildren) => <h2>{children}</h2>,
  PressableSurface: ({ children, accessibilityLabel, onPress }: React.PropsWithChildren<{ accessibilityLabel: string; onPress(): void }>) => <button role="link" aria-label={accessibilityLabel} onClick={onPress}>{children}</button>,
}));
import { PlacePracticalInfo } from "../src/components/PlacePracticalInfo";
import { PlaceBadges } from "../src/components/PlaceBadges";
import { cityWeekday } from "../src/lib/practicalPresentation";
import { parseCitySummaryResponse, parsePlaceResponse } from "../src/lib/api/contracts";

const now = new Date("2026-12-18T10:00:00Z"); // Friday
const info = {
  address: "Holstentorplatz 1, 23552 Lübeck", phone: "+49 (0)451 1224129", website: "https://www.example.org/visit",
  admissionPrice: "€8, reduced €5", openingHoursNote: "Closed on 24 December",
  openingHours: [{ day: "fri" as const, opens: "14:00", closes: "17:00" }, { day: "fri" as const, opens: "10:00", closes: "13:00" }],
};
const show = (props: Partial<React.ComponentProps<typeof PlacePracticalInfo>> = {}) => render(
  <PlacePracticalInfo info={info} verifiedAt="2026-12-01" coordinates={{ lat: 53.8662, lng: 10.6797 }} timezone="Europe/Berlin" now={now} onOpenFailed={vi.fn()} {...props} />,
);
afterEach(() => { cleanup(); state.locale = "en"; state.os = "ios"; state.openURL.mockReset().mockResolvedValue(undefined); });

describe("place practical information (#532)", () => {
  it.each([
    ["ios", "https://maps.apple.com/?q=Holstentorplatz%201%2C%2023552%20L%C3%BCbeck&ll=53.8662,10.6797"],
    ["android", "geo:53.8662,10.6797?q=Holstentorplatz%201%2C%2023552%20L%C3%BCbeck"],
  ])("opens maps, the dialer and the website on %s", (os, maps) => {
    state.os = os;
    show();
    for (const label of [/^Address/, /^Phone/, /^Website/]) fireEvent.click(screen.getByRole("link", { name: label }));
    expect(state.openURL.mock.calls.flat()).toEqual([maps, "tel:+494511224129", "https://www.example.org/visit"]);
    expect(screen.getByText("€8, reduced €5")).toBeTruthy();
  });

  it("lists the week with today highlighted, sorted spans and closed days", () => {
    show();
    const today = screen.getByTestId("opening-hours-today");
    expect(today.textContent).toContain("Friday · Today");
    expect(today.textContent?.indexOf("10:00–13:00")).toBeLessThan(today.textContent!.indexOf("14:00–17:00"));
    expect(screen.getAllByText("Closed")).toHaveLength(6);
    expect(screen.getByText("Closed on 24 December")).toBeTruthy();
  });

  it("uses the city's weekday, not the phone's", () => {
    expect(cityWeekday("Europe/Berlin", new Date("2026-12-18T23:30:00Z"))).toBe("sat");
    expect(cityWeekday(undefined, now)).toBeUndefined();
  });

  it("shows the check date and cautions only when it is old or missing", () => {
    const view = show();
    expect(screen.getByText(/Last checked/).textContent).toContain("Dec 1, 2026");
    expect(screen.queryByTestId("practical-info-stale")).toBeNull();
    view.unmount();
    show({ verifiedAt: "2026-01-01" });
    expect(screen.getByTestId("practical-info-stale")).toBeTruthy();
    cleanup();
    show({ verifiedAt: undefined });
    expect(screen.queryByText(/Last checked/)).toBeNull();
    expect(screen.getByTestId("practical-info-stale")).toBeTruthy();
  });

  it("renders nothing without facts and omits each empty field", () => {
    expect(show({ info: undefined }).container.innerHTML).toBe("");
    cleanup();
    show({ info: { address: "Markt 1" } });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByText("Opening hours")).toBeNull();
    expect(screen.queryByText("Admission")).toBeNull();
  });

  it("reports a link the device cannot open", async () => {
    const onOpenFailed = vi.fn();
    state.openURL.mockRejectedValue(new Error("no handler"));
    show({ onOpenFailed });
    fireEvent.click(screen.getByRole("link", { name: /^Phone/ }));
    await vi.waitFor(() => expect(onOpenFailed).toHaveBeenCalledOnce());
  });

  it.each([["de", "Öffnungszeiten", "Freitag · Heute"], ["ar", "ساعات العمل", "اليوم"]])("uses %s labels", (locale, hours, today) => {
    state.locale = locale;
    show();
    expect(screen.getByText(hours)).toBeTruthy();
    expect(screen.getByTestId("opening-hours-today").textContent).toContain(today);
  });

  it("badges must-see places and practical services, and leaves sights alone", () => {
    expect(render(<PlaceBadges />).container.innerHTML).toBe("");
    render(<PlaceBadges mustSee practicalKind="toilets" />);
    expect(screen.getByText("Must-see")).toBeTruthy();
    expect(screen.getByText("Toilets")).toBeTruthy();
  });
});

describe("practical information contract", () => {
  const localized = { requestedLocale: "en", resolvedLocale: "en", didFallback: false };
  const city = { slug: "lubeck", ...localized, media: [], content: { name: "Lübeck" } };
  const place = (extra: object) => ({ slug: "holstentor", category: "see", coordinates: { lat: 1, lng: 2 }, durationMinutes: 10, media: [], ...localized, content: { name: "Holstentor", shortDescription: "Gate" }, ...extra });

  it("reads valid facts and drops unsafe or malformed ones", () => {
    const parsed = parsePlaceResponse({ city, place: place({
      mustSee: true, practicalKind: "casino", practicalInfoVerifiedAt: "not a date",
      practicalInfo: { address: " Markt 1 ", website: "javascript:alert(1)", phone: "call me", openingHours: [{ day: "mon", opens: "10:00", closes: "09:00" }, { day: "tue", opens: "10:00", closes: "18:00" }] },
    }) }).place;
    expect(parsed.mustSee).toBe(true);
    expect(parsed.practicalKind).toBeUndefined();
    expect(parsed.practicalInfoVerifiedAt).toBeUndefined();
    expect(parsed.practicalInfo).toEqual({ address: "Markt 1", openingHours: [{ day: "tue", opens: "10:00", closes: "18:00" }] });
  });

  it("stays compatible with servers that send none of the fields", () => {
    expect(parsePlaceResponse({ city, place: place({}) }).place).not.toHaveProperty("practicalInfo");
  });

  it("keeps cards to badges only", () => {
    const [card] = parseCitySummaryResponse({ city, tours: [], places: [place({ mustSee: true, practicalKind: "atm", practicalInfo: info })] }).places;
    expect(card).toMatchObject({ mustSee: true, practicalKind: "atm" });
    expect(card).not.toHaveProperty("practicalInfo");
  });
});
