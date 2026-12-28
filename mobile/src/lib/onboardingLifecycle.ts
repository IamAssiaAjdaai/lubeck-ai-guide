import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, type NativeStackNavigationProp } from "expo-router";
import { useRef } from "react";

export const ONBOARDING_KEY = "citywalk:onboarding:v1";
export const HOME_CITY_KEY = "citywalk:home-city:v1";

type OnboardingStorage = Pick<typeof AsyncStorage, "getItem" | "setItem">;

const legacyMainAppKeys = [
  "citywalk:native:v2:active:lubeck",
  "citywalk:native:v2:saved",
  "citywalk:native:v2:places",
  "citywalk:local-trips:v1",
  "citywalk:local-trips:v2",
  "citywalk:live-walk:v1",
  ...["ar", "da", "de", "en", "es", "nl", "sv"].map(locale => `citywalk:public-content:v1:cities:${locale}`),
];

export function createOnboardingLifecycle(storage: OnboardingStorage) {
  let entered = false;
  let writing: Promise<void> | undefined;
  const listeners = new Set<() => void>();

  function complete() {
    if (!entered) {
      entered = true;
      listeners.forEach(listener => listener());
    }
    writing ??= storage.setItem(ONBOARDING_KEY, "entered").catch(() => { writing = undefined; });
    return writing;
  }

  return {
    /** The city the traveler's location (or choice) opened; Entdecken returns here. */
    async setCity(slug: string) { try { await storage.setItem(HOME_CITY_KEY, slug); } catch { /* optional */ } },
    async getCity() { try { return await storage.getItem(HOME_CITY_KEY); } catch { return null; } },
    complete,
    getEntered: () => entered,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async hasEntered() {
      if (entered) return true;
      try {
        if (await storage.getItem(ONBOARDING_KEY) === "entered") return true;
        // These keys are only written by the main app. Preserve legacy users and
        // their walks when upgrading from a release without an onboarding flag.
        const legacy = await Promise.all(legacyMainAppKeys.map(key => storage.getItem(key).catch(() => null)));
        if (legacy.some(value => value != null)) {
          await complete();
          return true;
        }
        return entered;
      } catch {
        // An unavailable storage bridge must not lock users out of the app.
        return true;
      }
    },
  };
}

export function isMainAppEntry(pathname: string) {
  return pathname === "/saved" || pathname === "/profile" || pathname.startsWith("/city/");
}

export const onboardingLifecycle = createOnboardingLifecycle(AsyncStorage);

export function useEnterMainApp() {
  const navigation = useNavigation<NativeStackNavigationProp<{ index: undefined; "account/index": undefined }>>();
  const entering = useRef(false);

  return async (destination: "home" | "account" = "home") => {
    if (entering.current) return;
    entering.current = true;
    await onboardingLifecycle.complete();
    navigation.reset(destination === "account"
      ? { index: 1, routes: [{ name: "index" }, { name: "account/index" }] }
      : { index: 0, routes: [{ name: "index" }] });
  };
}
