// @vitest-environment jsdom
// #497: a QR / campaign link `/open/:city/:slug?intent=build_walk` must open the
// walk planner, not the "content unavailable" recovery screen.
import React from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  params: {} as Record<string, string | string[] | undefined>,
  replace: vi.fn(),
  persist: vi.fn(async () => undefined),
  count: vi.fn(),
}));

vi.mock("expo-router", () => ({
  useLocalSearchParams: () => state.params,
  useRouter: () => ({ replace: state.replace }),
}));
vi.mock("../src/components/ui", () => ({
  Screen: ({ children }: React.PropsWithChildren) => <>{children}</>,
}));
vi.mock("../src/components/CitywalkLoading", () => ({ CitywalkLoading: () => null }));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: "de" }) }));
vi.mock("../src/lib/partnerListenCounts", () => ({ countPartnerListen: state.count }));
vi.mock("../src/lib/marketingAttribution", () => ({
  readNativeMarketingAttribution: (input: unknown) => input,
  persistNativeMarketingAttribution: state.persist,
}));

import NativeMarketingHandoffScreen from "../src/app/open/[citySlug]/[marketingSlug]";
import { normalizePlannerIntentScope } from "../src/lib/plannerReturnIntent";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.params = {};
});

async function openLink(params: Record<string, string>) {
  state.params = params;
  render(<NativeMarketingHandoffScreen />);
  await act(async () => {});
}

describe("QR / campaign deep link handoff", () => {
  it("hands a build_walk link to a walk route the planner accepts", async () => {
    await openLink({ citySlug: "lubeck", marketingSlug: "two-hours-in-lubeck", intent: "build_walk", utm_source: "qr" });

    expect(state.persist).toHaveBeenCalledOnce();
    expect(state.replace).toHaveBeenCalledOnce();
    const target = state.replace.mock.calls[0]?.[0] as { pathname: string; params: Record<string, string> };
    expect(target.pathname).toBe("/city/[citySlug]/walk");
    // walk.tsx shows ContentRecovery ("content unavailable") when this is undefined.
    expect(normalizePlannerIntentScope(target.params)).toBeDefined();
  });

  it("opens the same new-walk planner scope as a plain city entry", async () => {
    await openLink({ citySlug: "lubeck", marketingSlug: "qr-holstentor", intent: "build_walk" });

    const target = state.replace.mock.calls[0]?.[0] as { params: Record<string, string> };
    expect(normalizePlannerIntentScope(target.params)).toBe(normalizePlannerIntentScope({ citySlug: "lubeck" }));
  });

  it.each([
    ["place", "/city/lubeck/place/holstentor"],
    ["tour", "/city/lubeck/tour/holstentor"],
  ])("opens the scanned %s itself", async (intent, route) => {
    await openLink({ citySlug: "lubeck", marketingSlug: "holstentor", intent, utm_source: "qr" });

    expect(state.persist).toHaveBeenCalledOnce();
    expect(state.replace.mock.calls).toEqual([[route]]);
  });

  it("opens the place even when the attribution cannot be stored", async () => {
    state.persist.mockRejectedValueOnce(new Error("storage"));
    await openLink({ citySlug: "lubeck", marketingSlug: "holstentor", intent: "place" });

    expect(state.replace.mock.calls).toEqual([["/city/lubeck/place/holstentor"]]);
  });

  it("counts a scanned place once, but not other links (#495)", async () => {
    const link = { citySlug: "lubeck", marketingSlug: "holstentor" };
    await openLink({ ...link, intent: "place", utm_source: "qr" });
    expect(state.count.mock.calls).toEqual([[{ citySlug: "lubeck", placeSlug: "holstentor" }, "scan", "de"]]);
    cleanup();
    await openLink({ ...link, intent: "place", utm_source: "qr_web" });
    cleanup();
    await openLink({ ...link, intent: "tour", utm_source: "qr" });
    expect(state.count).toHaveBeenCalledOnce();
  });

  it.each([
    { citySlug: "lubeck", marketingSlug: "../account", intent: "place" },
    { citySlug: "lubeck", marketingSlug: "holstentor", intent: "constructor" },
  ])("sends an unsafe or unknown link home: %o", async (link) => {
    await openLink(link);
    expect(state.replace.mock.calls).toEqual([["/"]]);
  });

  it("still sends links without the build_walk intent home", async () => {
    await openLink({ citySlug: "lubeck", marketingSlug: "two-hours-in-lubeck" });

    expect(state.replace).toHaveBeenCalledWith("/");
    expect(state.persist).not.toHaveBeenCalled();
  });
});
