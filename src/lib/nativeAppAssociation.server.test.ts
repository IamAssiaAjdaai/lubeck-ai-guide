import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  buildAndroidAssetLinks,
  buildAppleAppSiteAssociation,
  resolveAppleAppLinkTeamId,
} from "@/lib/nativeAppAssociation.server";
import { getCitywalkSocialAuthConfiguration } from "@/lib/auth/socialProviders.server";

const FINGERPRINT_A = Array.from({ length: 32 }, (_, i) => (i * 7 % 256).toString(16).padStart(2, "0").toUpperCase()).join(":");
const FINGERPRINT_B = Array.from({ length: 32 }, (_, i) => (255 - i).toString(16).padStart(2, "0").toUpperCase()).join(":");

describe("native app association files", () => {
  it("builds the iOS association for only the handoff and draft preview paths", () => {
    expect(buildAppleAppSiteAssociation("TEAM123456")).toEqual({
      applinks: {
        apps: [],
        details: [
          {
            appID: "TEAM123456.com.citywalk.app",
            paths: ["/open/*/*", "/preview/*"],
          },
        ],
      },
    });
  });

  it("normalizes a lower-case Team ID", () => {
    expect(buildAppleAppSiteAssociation(" team123456 ")?.applinks.details[0].appID).toBe("TEAM123456.com.citywalk.app");
  });

  it.each(["TEAM123", "TEAM1234567", "TEAM-12345", "TEAM 12345"])("fails closed on malformed Team ID %s", (teamId) => {
    expect(buildAppleAppSiteAssociation(teamId)).toBeUndefined();
  });

  it("builds Android Digital Asset Links from approved signing fingerprints", () => {
    expect(buildAndroidAssetLinks(`${FINGERPRINT_A}, ${FINGERPRINT_B.toLowerCase()} ,${FINGERPRINT_A}`)).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.citywalk.app",
          sha256_cert_fingerprints: [FINGERPRINT_A, FINGERPRINT_B],
        },
      },
    ]);
  });

  it.each([
    ["a short value", "AA:BB"],
    ["missing separators", FINGERPRINT_A.replaceAll(":", "")],
    ["a SHA-1 fingerprint", FINGERPRINT_A.split(":").slice(0, 20).join(":")],
    ["one malformed entry among valid ones", `${FINGERPRINT_A},ZZ:${FINGERPRINT_B.slice(3)}`],
  ])("fails closed on %s", (_, fingerprints) => {
    expect(buildAndroidAssetLinks(fingerprints)).toBeUndefined();
  });

  it("fails closed when platform verification data is not configured", () => {
    expect(buildAppleAppSiteAssociation(undefined)).toBeUndefined();
    expect(buildAppleAppSiteAssociation("")).toBeUndefined();
    expect(buildAndroidAssetLinks(undefined)).toBeUndefined();
    expect(buildAndroidAssetLinks(" , ")).toBeUndefined();
  });
});

describe("app-link Team ID source", () => {
  it("prefers the dedicated app-link variable", () => {
    expect(resolveAppleAppLinkTeamId({ CITYWALK_APPLE_APP_LINK_TEAM_ID: "APPLINK123", CITYWALK_APPLE_TEAM_ID: "OAUTHT1234" })).toBe("APPLINK123");
  });

  it("falls back to the Sign in with Apple Team ID when only that is set", () => {
    expect(resolveAppleAppLinkTeamId({ CITYWALK_APPLE_TEAM_ID: "OAUTHT1234" })).toBe("OAUTHT1234");
    expect(resolveAppleAppLinkTeamId({})).toBeUndefined();
  });

  it("never half-configures Sign in with Apple when only app links are configured", () => {
    const environment = {
      CITYWALK_APPLE_APP_LINK_TEAM_ID: "APPLINK123",
      CITYWALK_ANDROID_APP_LINK_SHA256_CERT_FINGERPRINTS: FINGERPRINT_A,
    };
    expect(() => getCitywalkSocialAuthConfiguration(environment)).not.toThrow();
    expect(getCitywalkSocialAuthConfiguration(environment).socialProviders).toEqual({});
  });
});
