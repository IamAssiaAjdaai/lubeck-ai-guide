// @vitest-environment jsdom
import React, { useEffect } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { t } from "@citywalk/i18n";

const mocks = vi.hoisted(() => ({ access: vi.fn(), authorize: vi.fn(), session: undefined as { user: { id: string } } | undefined }));
vi.mock("../src/lib/auth/client", () => ({ nativeAuthClient: { useSession: () => ({ data: mocks.session }) } }));
vi.mock("../src/lib/cityUnlockAccess", () => ({ readCityUnlockAccess: mocks.access, cityPassEndLabel: (end: number) => `ends ${end}` }));
vi.mock("expo-router", () => ({ useFocusEffect: (callback: () => void) => useEffect(callback, [callback]) }));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: "en", direction: "ltr" }) }));
vi.mock("react-native", () => ({ StyleSheet: { create: (value: unknown) => value }, Platform: { OS: "ios" }, View: ({ children }: React.PropsWithChildren) => <div>{children}</div> }));
vi.mock("../src/components/CityPassBadge", () => ({ CityPassBadge: ({ ownedLabel }: { ownedLabel?: string }) => <span>{ownedLabel ? `owned:${ownedLabel}` : "locked"}</span> }));
vi.mock("../src/components/CityUnlockGate", () => ({ CityUnlockGate: ({ children }: { children(authorize: () => Promise<boolean>): React.ReactNode }) => children(mocks.authorize) }));
vi.mock("../src/components/ui", () => ({
  AppText: ({ children }: React.PropsWithChildren) => <p>{children}</p>,
  PrimaryButton: ({ label, onPress }: { label: string; onPress(): void }) => <button onClick={onPress}>{label}</button>,
}));
import { CityPassCard } from "../src/components/CityPassCard";

const get = t("en", "cityPass.get");
beforeEach(() => { vi.clearAllMocks(); mocks.session = undefined; mocks.access.mockResolvedValue({ active: false }); vi.stubEnv("EXPO_PUBLIC_CITYWALK_REVENUECAT_CITY_PASS", "1"); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

it("offers the pass to a guest, although every walk is free", () => {
  render(<CityPassCard citySlug="lubeck" cityName="Lübeck" />);
  expect(screen.getByRole("button", { name: get })).toBeTruthy();
  expect(mocks.access).not.toHaveBeenCalled();
});

it("stays hidden where the pass is not sold", () => {
  const { container, rerender } = render(<CityPassCard citySlug="hamburg" cityName="Hamburg" />);
  expect(container.innerHTML).toBe("");
  vi.stubEnv("EXPO_PUBLIC_CITYWALK_REVENUECAT_CITY_PASS", "");
  rerender(<CityPassCard citySlug="lubeck" cityName="Lübeck" />);
  expect(container.innerHTML).toBe("");
});

it("shows when the pass ends right after the purchase, and not to the next account", async () => {
  mocks.session = { user: { id: "a" } };
  mocks.authorize.mockImplementation(async () => { mocks.access.mockResolvedValue({ active: true, expiresAt: 7 }); return true; });
  const view = render(<CityPassCard citySlug="lubeck" cityName="Lübeck" />);
  fireEvent.click(screen.getByRole("button", { name: get }));
  await screen.findByText("ends 7");
  expect(screen.getByText(`owned:${t("en", "profile.passActive")}`)).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  mocks.session = { user: { id: "b" } };
  mocks.access.mockResolvedValue({ active: false });
  view.rerender(<CityPassCard citySlug="lubeck" cityName="Lübeck" />);
  await waitFor(() => expect(screen.getByRole("button", { name: get })).toBeTruthy());
  expect(screen.getByText("locked")).toBeTruthy();
});
