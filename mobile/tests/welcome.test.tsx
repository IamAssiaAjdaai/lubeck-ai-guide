// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { welcomeCopy, welcomePhotos } from "../src/lib/welcomeCopy";

const state = vi.hoisted(() => ({ locale: "en", reduced: false, replace: vi.fn(), resetRoot: vi.fn(), push: vi.fn(), back: vi.fn(), canGoBack: true, openURL: vi.fn().mockResolvedValue(undefined) }));
vi.mock("react-native", () => ({
  Platform: { select: () => "sans-serif-condensed" },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
  View: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  ScrollView: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  Modal: ({ children, visible }: React.PropsWithChildren<{ visible: boolean }>) => visible ? <div role="dialog">{children}</div> : null,
  useWindowDimensions: () => ({ height: 844, width: 390, fontScale: 1 }),
  Linking: { openURL: state.openURL },
}));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaView: ({ children }: React.PropsWithChildren) => <div>{children}</div>, useSafeAreaInsets: () => ({ top: 47, bottom: 34 }) }));
vi.mock("expo-router", () => ({ Stack: { Screen: () => null }, useNavigation: () => ({ reset: state.resetRoot }), useRouter: () => ({ replace: state.replace, push: state.push, back: state.back, canGoBack: () => state.canGoBack }) }));
vi.mock("expo-status-bar", () => ({ StatusBar: () => null }));
vi.mock("expo-image", () => ({ Image: () => null }));
vi.mock("../src/components/NativeContentImage", () => ({ NativeContentImage: ({ transition, source }: { transition: number; source: string }) => <div data-testid="hero" data-transition={transition} data-source={source} /> }));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: () => null }));
vi.mock("../src/components/LocaleSelector", () => ({ LocaleSelector: () => <button>Language</button> }));
vi.mock("../src/components/ui", () => ({
  AppText: ({ children, accessibilityRole }: React.PropsWithChildren<{ accessibilityRole?: string }>) => accessibilityRole === "header" ? <h1>{children}</h1> : <p role={accessibilityRole}>{children}</p>,
  PrimaryButton: ({ label, onPress, accessibilityLabel, accessibilityRole = "button" }: { label: string; onPress: () => void; accessibilityLabel?: string; accessibilityRole?: string }) => <button role={accessibilityRole} aria-label={accessibilityLabel} onClick={onPress}>{label}</button>,
  PressableSurface: ({ children, onPress, accessibilityLabel, accessibilityRole }: React.PropsWithChildren<{ onPress: () => void; accessibilityLabel: string; accessibilityRole: string }>) => <button role={accessibilityRole === "adjustable" ? "slider" : accessibilityRole} aria-label={accessibilityLabel} onClick={onPress}>{children}</button>,
}));
vi.mock("../src/lib/motion", () => ({ useReducedMotion: () => state.reduced }));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: state.locale, direction: state.locale === "ar" ? "rtl" : "ltr" }) }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { setItem: vi.fn().mockResolvedValue(undefined) } }));
import WelcomeScreen from "../src/app/welcome";

afterEach(() => { cleanup(); vi.clearAllMocks(); state.locale = "en"; state.reduced = false; state.canGoBack = true; });
describe("reference Global Welcome (native bridges mocked)", () => {
  // #501: the separate value-story screen was removed; Get Started enters the app as a guest.
  it("Get Started enters guest discovery directly, with no screen in between", async () => {
    render(<WelcomeScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Get Started" }));
    await waitFor(() => expect(state.resetRoot).toHaveBeenCalledExactlyOnceWith({ index: 0, routes: [{ name: "index" }] }));
    expect(state.push).not.toHaveBeenCalled();
  });
  it("shows one entry button, not a duplicate Explore Cities", () => {
    render(<WelcomeScreen />);
    expect(screen.queryByRole("button", { name: "Explore Cities" })).toBeNull();
  });
  it.each(Object.keys(welcomeCopy))("renders %s copy and guest exit", (locale) => {
    state.locale = locale;
    render(<WelcomeScreen />);
    const copy = welcomeCopy[locale as keyof typeof welcomeCopy];
    expect(screen.getByRole("heading").textContent).toBe(copy.title);
    expect(screen.getByRole("button", { name: copy.start })).toBeTruthy();
  });
  it("cycles three actual editorial photographs, opening on Lübeck, without navigating or activating a city", () => {
    render(<WelcomeScreen />);
    const firstSource = screen.getByTestId("hero").getAttribute("data-source");
    const sources = new Set<string | null>();
    for (let i = 0; i < welcomePhotos.length; i++) {
      sources.add(screen.getByTestId("hero").getAttribute("data-source"));
      fireEvent.click(screen.getByRole("slider", { name: `Show photo: ${welcomePhotos[i].city}` }));
      expect(screen.getByRole("slider", { name: `Show photo: ${welcomePhotos[(i + 1) % welcomePhotos.length].city}` })).toBeTruthy();
    }
    expect(sources.size).toBe(3);
    expect(welcomePhotos[0].city).toBe("Lübeck");
    expect(screen.getByTestId("hero").getAttribute("data-source")).toBe(firstSource);
    expect(state.replace).not.toHaveBeenCalled();
  });
  it("disables the photograph transition with reduced motion", () => {
    state.reduced = true;
    render(<WelcomeScreen />);
    expect(screen.getByTestId("hero").getAttribute("data-transition")).toBe("0");
  });
  it.each(welcomePhotos)("shows accurate attribution and working source/license actions for $city", (photo) => {
    render(<WelcomeScreen />);
    for (let i = 0; i < welcomePhotos.indexOf(photo); i++) {
      fireEvent.click(screen.getByRole("slider"));
    }
    fireEvent.click(screen.getByRole("button", { name: "Photo credits" }));
    expect(screen.getByText(photo.credit)).toBeTruthy();
    expect(screen.getByText(photo.licenseName)).toBeTruthy();
    expect(screen.getByText(welcomeCopy.en.inspiration)).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "View source photo" }));
    expect(state.openURL).toHaveBeenCalledWith(photo.source);
    fireEvent.click(screen.getByRole("link", { name: "View license" }));
    expect(state.openURL).toHaveBeenCalledWith(photo.license);
  });
  it("recovers from a failed credit link without blocking guest discovery", async () => {
    state.openURL.mockRejectedValueOnce(new Error("offline"));
    render(<WelcomeScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Photo credits" }));
    fireEvent.click(screen.getByRole("link", { name: "View source photo" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("could not be opened"));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Get Started" }));
    await waitFor(() => expect(state.resetRoot).toHaveBeenCalledOnce());
  });
});
