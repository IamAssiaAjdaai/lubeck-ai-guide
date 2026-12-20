// @vitest-environment jsdom
import React, { useEffect } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { t } from "@citywalk/i18n";

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), authorize: vi.fn(), player: vi.fn(), focus: () => {} , unmounted: vi.fn() }));
vi.mock("../src/lib/api/instance", () => ({ citywalkApi: { fetchAuthenticated: mocks.fetch, resolveUrl: (path: string) => `https://citywalk.example${path}` } }));
vi.mock("../src/lib/auth/client", () => ({ nativeAuthClient: { getCookie: async () => "session=1" } }));
vi.mock("expo-router", () => ({ useFocusEffect: (callback: () => void) => { mocks.focus = callback; useEffect(callback, [callback]); } }));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: "de", direction: "ltr", messages: { retry: "Retry" } }) }));
vi.mock("react-native", () => ({ StyleSheet: { create: (value: unknown) => value }, Platform: { OS: "ios" }, View: ({ children }: React.PropsWithChildren) => <div>{children}</div> }));
vi.mock("../src/components/CityPassBadge", () => ({ CityPassBadge: () => null }));
vi.mock("../src/components/CityUnlockGate", () => ({ CityUnlockGate: ({ children }: { children(authorize: () => Promise<boolean>): React.ReactNode }) => { useEffect(() => () => { mocks.unmounted(); }, []); return children(mocks.authorize); } }));
vi.mock("../src/components/NativeAudioPlayer", () => ({ NativeAudioPlayer: (props: unknown) => { mocks.player(props); return <p>player</p>; } }));
vi.mock("../src/components/ui", () => ({
  AppText: ({ children }: React.PropsWithChildren) => <p>{children}</p>,
  PrimaryButton: ({ label, onPress }: { label: string; onPress(): void }) => <button onClick={onPress}>{label}</button>,
}));
import { CityPassAudio } from "../src/components/CityPassLock";
import { loadCityPassAudio, loadCityPassStops } from "../src/lib/cityPassContent";

const audio = { url: "/api/commerce/media/abc-1", locale: "de", durationSeconds: 60 };
const show = () => render(<CityPassAudio citySlug="lubeck" cityName="Lübeck" placeSlug="rathaus" title="Rathaus" />);
beforeEach(() => { vi.clearAllMocks(); mocks.fetch.mockResolvedValue(Response.json({}, { status: 403 })); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

it("tells a traveler without a pass that the audio is locked, and offers no purchase while billing is off", async () => {
  show();
  await screen.findByText(t("de", "cityPass.audioLocked"));
  expect(screen.getByText(t("de", "cityPass.unavailable"))).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("plays the audio as soon as the pass is bought", async () => {
  vi.stubEnv("EXPO_PUBLIC_CITYWALK_REVENUECAT_CITY_PASS", "1");
  mocks.authorize.mockImplementation(async () => { mocks.fetch.mockResolvedValue(Response.json(audio)); return true; });
  show();
  fireEvent.click(await screen.findByRole("button", { name: t("de", "cityPass.get") }));
  await screen.findByText("player");
  expect(mocks.player).toHaveBeenCalledWith(expect.objectContaining({
    source: "https://citywalk.example/api/commerce/media/abc-1", headers: { Cookie: "session=1" }, durationSeconds: 60,
  }));
});

it("offers a retry when the server cannot answer", async () => {
  mocks.fetch.mockResolvedValueOnce(Response.json({}, { status: 503 }));
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  await waitFor(() => expect(screen.getByText(t("de", "cityPass.audioLocked"))).toBeTruthy());
});

it("never sends the session to another address", async () => {
  mocks.fetch.mockResolvedValue(Response.json({ ...audio, url: "https://evil.example/a.mp3" }));
  await expect(loadCityPassAudio("lubeck", "rathaus", "de")).rejects.toThrow("access-unavailable");
});

it("reads the stops of a walk for pass holders only", async () => {
  expect(await loadCityPassStops("lubeck", "gaenge")).toBeUndefined();
  mocks.fetch.mockResolvedValue(Response.json({ stops: [{ placeSlug: "rathaus", position: 1 }] }));
  expect(await loadCityPassStops("lubeck", "gaenge")).toEqual([{ placeSlug: "rathaus", position: 1 }]);
  expect(mocks.fetch).toHaveBeenLastCalledWith("/api/commerce/city-pass/lubeck/walks/gaenge");
});

it("keeps the purchase sheet mounted when the traveler returns from sign-in", async () => {
  vi.stubEnv("EXPO_PUBLIC_CITYWALK_REVENUECAT_CITY_PASS", "1");
  show();
  await screen.findByRole("button", { name: t("de", "cityPass.get") });
  await act(async () => { mocks.focus(); });
  mocks.fetch.mockResolvedValueOnce(Response.json({}, { status: 503 }));
  await act(async () => { mocks.focus(); });
  expect(screen.getByRole("button", { name: t("de", "cityPass.get") })).toBeTruthy();
  expect(mocks.unmounted).not.toHaveBeenCalled();
});
