import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { path, optOut } = vi.hoisted(() => ({ path: { value: "/" }, optOut: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => path.value }));
vi.mock("posthog-js", () => ({ default: { opt_out_capturing: optOut } }));

import { AnalyticsConsentBanner, AnalyticsConsentPreferences } from "@/components/AnalyticsConsentControl";
import { getAnalyticsConsent } from "@/lib/analyticsConsent";
import { consentLocale } from "@/lib/legalPages";

const reload = vi.fn();
const decisions = new Map<string, string>();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", "test");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://posthog.test");
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => decisions.get(key) ?? null,
    setItem: (key: string, value: string) => void decisions.set(key, value),
    removeItem: (key: string) => void decisions.delete(key),
  });
  vi.stubGlobal("location", { ...window.location, reload });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  decisions.clear();
  reload.mockClear();
});

describe("analytics consent controls (#494)", () => {
  it.each([
    ["/privacy", "Decline", "Accept", "/privacy"],
    ["/impressum", "Ablehnen", "Akzeptieren", "/privacy"],
  ])("gives both answers the same weight on %s", (pathname, decline, accept, privacy) => {
    path.value = pathname;
    render(<AnalyticsConsentBanner />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual([decline, accept]);
    expect(buttons[0].className).toBe(buttons[1].className);
    expect(screen.getByRole("link").getAttribute("href")).toBe(privacy);
  });

  it.each([["Ablehnen", "denied"], ["Akzeptieren", "granted"]])("stores %s with one click", (name, decision) => {
    path.value = "/hilfe";
    render(<AnalyticsConsentBanner />);
    expect(getAnalyticsConsent()).toBe("unset");
    fireEvent.click(screen.getByRole("button", { name }));
    expect(getAnalyticsConsent()).toBe(decision);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("keeps both answers equal when the choice is changed later", () => {
    render(<AnalyticsConsentPreferences locale="de" />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(["Ablehnen", "Akzeptieren"]);
    expect(buttons[0].className).toBe(buttons[1].className);
    expect(screen.getByText("noch nicht entschieden")).toBeDefined();
  });

  it.each([
    ["/account/reset-password", "de-DE", "de"], ["/account/reset-password", "en-US", "en"], ["/account/reset-password", undefined, "en"], ["/account/reset-password", "den", "en"],
    ["/", "en-US", "de"], ["/en", "de-DE", "en"], ["/museen-hotels", "en-US", "de"], ["/en/museums-hotels", "de-DE", "en"],
    ["/de/account", "en-US", "de"], ["/en/account", "de-DE", "en"],
    ["/imprint", "de-DE", "en"], ["/agb", "en-US", "de"],
  ] as const)("on %s with browser language %s speaks %s", (pathname, language, expected) => {
    expect(consentLocale(pathname, language)).toBe(expected);
  });
});
