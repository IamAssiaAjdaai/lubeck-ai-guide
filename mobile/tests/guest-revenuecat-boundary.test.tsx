// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: { user: { id: "synthetic-guest-release-account" } } as { user: { id: string } } | null,
  pending: false,
  sync: vi.fn(async (_account?: string) => {}),
}));
vi.mock("../src/lib/auth/client", () => ({ nativeAuthClient: { useSession: () => ({ data: mocks.session, isPending: mocks.pending }) } }));
vi.mock("../src/lib/revenueCat", () => ({ syncRevenueCatIdentity: mocks.sync }));
import { RevenueCatIdentitySync } from "../src/components/RevenueCatIdentitySync";

beforeEach(() => {
  mocks.sync.mockClear(); mocks.pending = false; mocks.session = { user: { id: "synthetic-guest-release-account" } };
  vi.stubEnv("EXPO_PUBLIC_CITYWALK_REVENUECAT_PREMIUM", "0");
  vi.stubEnv("EXPO_PUBLIC_CITYWALK_REVENUECAT_CITY_PASS", "0");
  vi.stubEnv("EXPO_PUBLIC_CITYWALK_BILLING", "disabled");
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY", "public-key-presence-must-not-enable-a-feature");
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe("guest release does not initialize the billing SDK through identity synchronization", () => {
  it("does not synchronize a signed-in identity when both paid features are disabled", () => {
    render(<RevenueCatIdentitySync />); expect(mocks.sync).not.toHaveBeenCalled();
  });
  it("does not initialize an anonymous billing identity for a guest", () => {
    mocks.session = null; render(<RevenueCatIdentitySync />); expect(mocks.sync).not.toHaveBeenCalled();
  });
  it.each(["EXPO_PUBLIC_CITYWALK_REVENUECAT_PREMIUM", "EXPO_PUBLIC_CITYWALK_REVENUECAT_CITY_PASS"])("preserves approved identity sync when %s is enabled", flag => {
    vi.stubEnv(flag, "1"); render(<RevenueCatIdentitySync />);
    expect(mocks.sync).toHaveBeenCalledExactlyOnceWith("synthetic-guest-release-account");
  });
  it("waits for the auth session even if a paid feature is enabled", () => {
    vi.stubEnv("EXPO_PUBLIC_CITYWALK_REVENUECAT_PREMIUM", "1"); mocks.pending = true;
    render(<RevenueCatIdentitySync />); expect(mocks.sync).not.toHaveBeenCalled();
  });
  it("does not configure RevenueCat during account switches while paid features stay disabled", () => {
    const view = render(<RevenueCatIdentitySync />); mocks.session = { user: { id: "another-synthetic-account" } };
    view.rerender(<RevenueCatIdentitySync />); expect(mocks.sync).not.toHaveBeenCalled();
  });
});
