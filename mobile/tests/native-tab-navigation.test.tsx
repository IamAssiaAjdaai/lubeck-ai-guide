// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ path: "/", params: {} as Record<string, string>, locale: "en", navigate: vi.fn(), dismissTo: vi.fn(), transitionEnd: undefined as (() => void) | undefined }));
vi.mock("expo-router", () => ({
  usePathname: () => state.path,
  useLocalSearchParams: () => state.params,
  useRouter: () => ({ navigate: state.navigate, dismissTo: state.dismissTo }),
  useRoute: () => ({ name: state.path === "/" ? "index" : state.path === "/saved" ? "saved" : state.path === "/profile" ? "profile" : state.path === "/account" ? "account/index" : state.path === "/city/lubeck" ? "city/[citySlug]/index" : state.path === "/city/lubeck/explore" ? "city/[citySlug]/explore" : "city/[citySlug]/place/[placeSlug]" }),
  useNavigation: () => ({ isFocused: () => true, addListener: (_event: string, callback: () => void) => { state.transitionEnd = callback; return () => { state.transitionEnd = undefined; }; } }),
}));
vi.mock("react-native", () => ({
  StyleSheet: { create: (s: unknown) => s },
  useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
  View: ({ children, style, accessibilityRole }: React.PropsWithChildren<{ style: unknown; accessibilityRole?: string }>) => <div role={accessibilityRole} data-style={JSON.stringify(style)}>{children}</div>,
  Text: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
  Pressable: ({ children, onPress, accessibilityLabel, accessibilityState }: React.PropsWithChildren<{ onPress: () => void; accessibilityLabel: string; accessibilityState: { selected: boolean } }>) => <button role="tab" aria-label={accessibilityLabel} aria-selected={accessibilityState.selected} onClick={onPress}>{children}</button>,
}));
vi.mock("expo-image", () => ({ Image: () => null }));
vi.mock("../src/components/LocaleSelector", () => ({ LocaleSelector: () => null }));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: () => null }));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: state.locale, direction: state.locale === "ar" ? "rtl" : "ltr" }) }));
import { NativeBottomNavigation } from "../src/components/NativeChrome";
import { NativeTabScrollProvider, useRootTabScroll } from "../src/lib/tabNavigation";
import { walkCopy } from "@citywalk/traveler-core/walkCopy";
function Root({ scroll }: { scroll: () => void }) { useRootTabScroll(scroll); return <NativeBottomNavigation onScrollToTop={scroll} />; }
afterEach(() => { cleanup(); vi.clearAllMocks(); state.locale = "en"; });
describe("native active-tab reselection", () => {
  it.each([
    ["/", {}, "home"], ["/city/lubeck/explore", { citySlug: "lubeck" }, "explore"],
    ["/saved", { view: "trips" }, "trips"], ["/saved", {}, "saved"], ["/profile", {}, "profile"],
  ] as const)("scrolls %s (%s) to top without replacing navigation history", (path, params, tab) => {
    state.path = path; state.params = params;
    const scroll = vi.fn();
    render(<NativeTabScrollProvider><Root scroll={scroll} /></NativeTabScrollProvider>);
    fireEvent.click(screen.getByRole("tab", { name: walkCopy("en")[tab] }));
    expect(scroll).toHaveBeenCalledOnce();
    expect(state.navigate).not.toHaveBeenCalled();
    expect(state.dismissTo).not.toHaveBeenCalled();
  });
  it("opens Lübeck places directly from Home", () => {
    state.path = "/"; state.params = {};
    render(<NativeTabScrollProvider><Root scroll={vi.fn()} /></NativeTabScrollProvider>);
    fireEvent.click(screen.getByRole("tab", { name: "Explore" }));
    expect(state.navigate).toHaveBeenCalledWith({ pathname: "/city/[citySlug]/explore", params: { citySlug: "lubeck" } });
  });

  it("retains the city after returning Home and changing language", () => {
    state.path = "/city/sample-city"; state.params = { citySlug: "sample-city" };
    const tabs = () => <NativeTabScrollProvider><Root scroll={vi.fn()} /></NativeTabScrollProvider>;
    const { rerender } = render(tabs());
    state.path = "/"; state.params = {}; state.locale = "de";
    rerender(tabs());
    fireEvent.click(screen.getByRole("tab", { name: walkCopy("de").explore }));
    expect(state.navigate).toHaveBeenCalledWith({ pathname: "/city/[citySlug]/explore", params: { citySlug: "sample-city" } });
  });

  it("navigates normally to a different tab", () => {
    state.path = "/"; state.params = {};
    const scroll = vi.fn();
    render(<NativeTabScrollProvider><Root scroll={scroll} /></NativeTabScrollProvider>);
    fireEvent.click(screen.getByRole("tab", { name: "Saved" }));
    expect(state.navigate).toHaveBeenCalledWith("/saved");
    expect(scroll).not.toHaveBeenCalled();
  });
  it("dismisses nested Explore to the dedicated Explore root and scrolls when the root focuses", () => {
    state.path = "/city/lubeck/place/holstentor"; state.params = { citySlug: "lubeck" };
    const scroll = vi.fn();
    const { rerender } = render(<NativeTabScrollProvider><Root scroll={scroll} /></NativeTabScrollProvider>);
    fireEvent.click(screen.getByRole("tab", { name: "Explore" }));
    expect(state.dismissTo).toHaveBeenCalledWith({ pathname: "/city/[citySlug]/explore", params: { citySlug: "lubeck" } });
    expect(scroll).not.toHaveBeenCalled();
    state.path = "/city/lubeck/explore";
    rerender(<NativeTabScrollProvider><Root scroll={scroll} /></NativeTabScrollProvider>);
    expect(scroll).not.toHaveBeenCalled();
    state.transitionEnd?.();
    expect(scroll).toHaveBeenCalledOnce();
    state.transitionEnd?.();
    expect(scroll).toHaveBeenCalledOnce();
  });
  it("returns nested account settings to Profile root before scrolling", () => {
    state.path = "/account"; state.params = {};
    const scroll = vi.fn();
    const { rerender } = render(<NativeTabScrollProvider><Root scroll={scroll} /></NativeTabScrollProvider>);
    fireEvent.click(screen.getByRole("tab", { name: "Profile" }));
    expect(state.dismissTo).toHaveBeenCalledWith("/profile");
    expect(scroll).not.toHaveBeenCalled();
    state.path = "/profile";
    rerender(<NativeTabScrollProvider><Root scroll={scroll} /></NativeTabScrollProvider>);
    state.transitionEnd?.();
    expect(scroll).toHaveBeenCalledOnce();
  });
  it("uses one RTL row with localized labels, without double-reversing the tab array", () => {
    state.path = "/"; state.params = {}; state.locale = "ar";
    render(<NativeTabScrollProvider><Root scroll={vi.fn()} /></NativeTabScrollProvider>);
    const t = walkCopy("ar");
    expect(screen.getAllByRole("tab").map(el => el.getAttribute("aria-label"))).toEqual([t.home, t.explore, t.trips, t.saved, t.profile]);
    expect(screen.getByRole("tablist").dataset.style).toContain('"direction":"rtl"');
  });
});
