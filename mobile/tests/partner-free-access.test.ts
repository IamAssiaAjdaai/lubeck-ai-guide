import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: undefined as Record<string, unknown> | undefined,
  account: undefined as string | undefined,
  premium: vi.fn(async () => false),
  upsert: vi.fn(async () => true),
  stop: vi.fn(async () => undefined),
}));
vi.mock("react-native", () => ({ Platform: { OS: "ios", Version: "18.0" } }));
vi.mock("expo-location", () => ({
  PermissionStatus: { GRANTED: "granted" }, Accuracy: { Balanced: 3 }, ActivityType: { Fitness: 3 },
  hasServicesEnabledAsync: async () => true,
  getForegroundPermissionsAsync: async () => ({ status: "granted" }),
  getBackgroundPermissionsAsync: async () => ({ status: "granted" }),
  startLocationUpdatesAsync: async () => undefined,
  stopLocationUpdatesAsync: mocks.stop,
  getCurrentPositionAsync: async () => { throw new Error("no fix"); },
}));
vi.mock("expo-task-manager", () => ({
  isTaskDefined: () => true, isAvailableAsync: async () => true, isTaskRegisteredAsync: async () => true,
}));
vi.mock("../src/lib/auth/client", () => ({
  nativeAuthClient: { getSession: async () => ({ data: mocks.account ? { user: { id: mocks.account } } : null }) },
}));
vi.mock("../src/lib/premiumAccess", () => ({ readPremiumAccess: mocks.premium }));
vi.mock("../src/lib/liveWalkActivity", () => ({
  upsertCitywalkLiveActivity: mocks.upsert, endCitywalkLiveActivity: async () => undefined,
}));
vi.mock("../src/lib/liveWalkStorage", () => ({
  loadLiveWalkSession: async () => mocks.session,
  saveLiveWalkSession: async (session: Record<string, unknown>) => { mocks.session = session; },
  setLiveWalkEnabled: async (enabled: boolean) => { mocks.session = { ...mocks.session, enabled }; },
  clearLiveWalkSession: async () => undefined,
}));

import { enableCitywalkLiveWalk, refreshCitywalkLiveActivity } from "../src/lib/backgroundWalk";
import { isPartnerFreeWalk } from "../src/lib/partnerAccess";
import type { PublicPlaceCard } from "../src/lib/api/contracts";

const point = { lat: 53.86, lng: 10.68 };
const places = [{ slug: "museum", freeAccess: true }, { slug: "garden", freeAccess: true }, { slug: "church" }] as PublicPlaceCard[];

describe("free partner walks (#499)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.account = undefined;
    mocks.session = {
      version: 1, enabled: true, journeyId: "walk", citySlug: "lubeck", cityName: "Lübeck", locale: "en",
      plannedMinutes: 60, startedAt: Date.now(), visitedCount: 0, totalStops: 1, takeBack: false, routeSignature: "x",
      stops: [{ slug: "museum", name: "Museum", point, durationMinutes: 10, storyReady: false }],
      proximity: { state: "normal", arrivalSamples: 0 },
    };
  });

  it("is free only while every stop is partner content", () => {
    expect(isPartnerFreeWalk({ visited: ["garden"], remaining: ["museum"] }, places)).toBe(true);
    expect(isPartnerFreeWalk({ visited: ["museum"], remaining: [] }, places)).toBe(true);
    expect(isPartnerFreeWalk({ visited: [], remaining: ["museum", "church"] }, places)).toBe(false);
    expect(isPartnerFreeWalk({ visited: ["unpublished"], remaining: ["museum"] }, places)).toBe(false);
    expect(isPartnerFreeWalk({ visited: [], remaining: [] }, places)).toBe(false);
    expect(isPartnerFreeWalk(undefined, places)).toBe(false);
  });

  it("runs Live Walk for a guest on a partner walk without asking for Premium", async () => {
    mocks.session = { ...mocks.session, partnerFree: true };
    expect(await enableCitywalkLiveWalk()).toBe("enabled");
    expect(await refreshCitywalkLiveActivity(point)).toBe(true);
    expect(mocks.upsert).toHaveBeenCalled();
    expect(mocks.premium).not.toHaveBeenCalled();
  });

  it("still refuses a guest on an ordinary walk and stops a running one", async () => {
    expect(await enableCitywalkLiveWalk()).toBe("unavailable");
    expect(await refreshCitywalkLiveActivity(point)).toBe(false);
    expect(mocks.session?.enabled).toBe(false);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
