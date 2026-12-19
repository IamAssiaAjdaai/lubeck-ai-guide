import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseArgs, planUpdate, resolveProfile } from "../scripts/publish-update.mjs";

// #502 (C6): small JS fixes reach installed builds through expo-updates
// without a new store binary.
const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8"));
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const projectId = "ce652902-908a-4e73-8c2c-9ee5aafbfd53";

describe("#502 over-the-air updates", () => {
  it("ships expo-updates pinned to the app's Expo SDK", () => {
    expect(pkg.dependencies["expo-updates"]).toMatch(/^~57\./);
    expect(pkg.dependencies.expo).toMatch(/^~57\./);
  });

  it("downloads updates from this EAS project only", () => {
    expect(app.updates.url).toBe(`https://u.expo.dev/${projectId}`);
    expect(app.extra.eas.projectId).toBe(projectId);
  });

  it("never delays app start for a download; a new update applies on the next launch", () => {
    expect(app.updates.checkAutomatically).toBe("ON_LOAD");
    expect(app.updates.fallbackToCacheTimeout).toBe(0);
  });

  it("only sends an update to binaries with the same app version", () => {
    // A JS update that needs new native code must ship as a new version.
    expect(app.runtimeVersion).toEqual({ policy: "appVersion" });
  });

  it("gives every build profile its own channel, so a TestFlight fix never reaches the store build by accident", () => {
    const channels = Object.fromEntries(Object.entries(eas.build).map(([name, profile]) => [name, (profile as { channel?: string }).channel]));
    for (const [name, channel] of Object.entries(channels)) expect(channel, name).toBe(name);
    expect(new Set(Object.values(channels)).size).toBe(Object.keys(channels).length);
    expect(channels["store-beta"]).not.toBe(channels.production);
  });
});

describe("#502 publish-update script", () => {
  it("bundles a store update with the store build's env, not the development fallback", () => {
    const plan = planUpdate(eas, parseArgs(["store-beta", "--message", "Fix walk times"]));
    expect(plan.channel).toBe("store-beta");
    expect(plan.env.EXPO_PUBLIC_CITYWALK_ENV).toBe("production");
    expect(plan.env.EXPO_PUBLIC_CITYWALK_API_ORIGIN).toBe("https://getcitywalk.com");
    expect(plan.env.EXPO_PUBLIC_CITYWALK_BILLING).toBe("disabled");
    expect(plan.command).toEqual(expect.arrayContaining(["update", "--channel", "store-beta", "--environment", "production"]));
  });

  it("inherits env through extends exactly like the EAS build", () => {
    const qa = resolveProfile(eas.build, "christmas-qa");
    expect(qa.env).toEqual(eas.build.production.env);
    expect(qa.channel).toBe("christmas-qa");
  });

  it("refuses dev-client profiles, unknown platforms and untraceable updates", () => {
    expect(() => planUpdate(eas, parseArgs(["development", "--message", "x"]))).toThrow(/Choose one of/);
    expect(() => planUpdate(eas, parseArgs(["production"]))).toThrow(/--message is required/);
    expect(() => planUpdate(eas, parseArgs(["production", "--message", "x", "--platform", "web"]))).toThrow(/--platform/);
    expect(() => parseArgs(["production", "--force"])).toThrow(/Unknown argument/);
  });
});

describe("#503 release 1.0.1", () => {
  it("ships as 1.0.1, so OTA updates for 1.0.1 never reach the 1.0.0 binary", () => {
    expect(app.version).toBe("1.0.1");
    expect(pkg.version).toBe(app.version);
  });
});
