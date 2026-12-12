import { readFileSync } from "node:fs";
import { describe, expect, it, vi, afterEach } from "vitest";
import { resolveApiOrigin } from "../src/lib/api/environment";
import { createCitywalkExpoConfig } from "../app.config";
import { premiumEnabled } from "../src/lib/revenueCatPremiumCore";
import { revenueCatCityPassEnabled, cityUnlockPreviewEnabled } from "../src/lib/cityUnlock";

const profiles = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8")).build;
const env = profiles.production.env as Record<string, string>;
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("guest-first Christmas candidate build boundaries", () => {
  it("uses the public production API and retains the store identity configuration", () => {
    expect(env.EXPO_PUBLIC_CITYWALK_ENV).toBe("production");
    expect(env.EXPO_PUBLIC_CITYWALK_API_ORIGIN).toBe("https://getcitywalk.com");
    expect(profiles.production.environment).toBe("production");
    const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
    expect(app.runtimeVersion).toEqual({ policy: "appVersion" });
    expect(app.extra.eas.projectId).toBe("ce652902-908a-4e73-8c2c-9ee5aafbfd53");
  });
  it("keeps actual Premium, City Pass and preview-unlock feature boundaries closed", () => {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    expect(premiumEnabled()).toBe(false);
    expect(revenueCatCityPassEnabled()).toBe(false);
    expect(cityUnlockPreviewEnabled()).toBe(false);
    expect(env.EXPO_PUBLIC_CITYWALK_BILLING).toBe("disabled");
    expect(env).not.toHaveProperty("EXPO_PUBLIC_REVENUECAT_IOS_API_KEY");
    expect(env).not.toHaveProperty("EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY");
    expect(Object.values(env).every(value => value.length > 0)).toBe(true);
  });
  it("removes unused overlay and shared-storage permissions only from production builds", () => {
    const input = { name: "CITYWALK", slug: "citywalk-mobile", android: { blockedPermissions: ["android.permission.CAMERA"] } };
    const production = createCitywalkExpoConfig(input, "production");
    expect(production.android?.blockedPermissions).toEqual([
      "android.permission.CAMERA", "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE",
    ]);
    expect(production.android?.blockedPermissions).not.toContain("android.permission.ACCESS_FINE_LOCATION");
    expect(createCitywalkExpoConfig(input, "development").android?.blockedPermissions).toEqual(["android.permission.CAMERA"]);
  });
  it("fails closed without an origin in release code while retaining the development fallback", () => {
    vi.stubGlobal("__DEV__", false);
    expect(() => resolveApiOrigin({ environment: "development" })).toThrow("API origin is required");
    expect(resolveApiOrigin({ environment: "production", configuredOrigin: env.EXPO_PUBLIC_CITYWALK_API_ORIGIN })).toBe("https://getcitywalk.com");
    vi.stubGlobal("__DEV__", true);
    expect(resolveApiOrigin({ environment: "development" })).toBe("http://localhost:3000");
  });
  it("offers a non-store APK profile without incrementing remote version counters", () => {
    expect(profiles["christmas-qa"]).toEqual({
      extends: "production", distribution: "internal", autoIncrement: false, android: { buildType: "apk" },
    });
    expect(profiles.production.autoIncrement).toBe(true);
  });
});
