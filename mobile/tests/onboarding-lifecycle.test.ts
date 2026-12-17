import { describe, expect, it, vi } from "vitest";
import { createOnboardingLifecycle, isMainAppEntry, ONBOARDING_KEY } from "../src/lib/onboardingLifecycle";

vi.mock("expo-router", () => ({}));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

function storage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: vi.fn(async (key: string) => values.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => { values.set(key, value); }),
  };
}

describe("onboarding lifecycle", () => {
  it("recognizes direct main-app entry while leaving account callbacks and intro routes alone", () => {
    expect(["/city/lubeck/place/holstentor", "/city/lubeck/walk", "/saved", "/profile"].every(isMainAppEntry)).toBe(true);
    expect(["/", "/welcome", "/introduction", "/account", "/open/lubeck/holstentor"].some(isMainAppEntry)).toBe(false);
  });

  it("updates a mounted launch screen even when navigation retains its index route", async () => {
    const lifecycle = createOnboardingLifecycle(storage());
    const listener = vi.fn(() => expect(lifecycle.getEntered()).toBe(true));
    const unsubscribe = lifecycle.subscribe(listener);
    await lifecycle.complete();
    await lifecycle.complete();
    unsubscribe();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("keeps a clean or incomplete installation at Welcome", async () => {
    const store = storage({ "citywalk:locale": "de" });
    expect(await createOnboardingLifecycle(store).hasEntered()).toBe(false);
    expect(store.setItem).not.toHaveBeenCalled();
  });

  it("honors a completed or intentionally skipped onboarding after a cold restart", async () => {
    const store = storage();
    await createOnboardingLifecycle(store).complete();
    expect(store.setItem).toHaveBeenCalledExactlyOnceWith(ONBOARDING_KEY, "entered");
    expect(await createOnboardingLifecycle(store).hasEntered()).toBe(true);
  });

  it.each(["citywalk:native:v2:active:lubeck", "citywalk:local-trips:v1", "citywalk:public-content:v1:cities:en"])(
    "recognizes established use from %s without replacing existing state",
    async key => {
      const store = storage({ [key]: "existing" });
      expect(await createOnboardingLifecycle(store).hasEntered()).toBe(true);
      expect(await store.getItem(key)).toBe("existing");
      expect(store.setItem).toHaveBeenCalledExactlyOnceWith(ONBOARDING_KEY, "entered");
    },
  );

  it("keeps the current guest session available if the marker write fails", async () => {
    const store = storage();
    store.setItem.mockRejectedValueOnce(new Error("storage unavailable"));
    const current = createOnboardingLifecycle(store);
    await current.complete();
    expect(await current.hasEntered()).toBe(true);
    expect(await createOnboardingLifecycle(store).hasEntered()).toBe(false);
  });
});
