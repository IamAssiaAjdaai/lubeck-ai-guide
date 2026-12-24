import "server-only";

import {
  CITYWALK_ANDROID_PACKAGE,
  CITYWALK_IOS_BUNDLE_IDENTIFIER,
} from "@/lib/nativeAppHandoff";

// App links use their own variables. CITYWALK_APPLE_TEAM_ID also belongs to the
// Sign in with Apple provider, which refuses to start when only part of its
// configuration is present, so setting it alone in a runtime would break auth.
// It is still read as a fallback where that full Apple configuration exists.
const APPLE_TEAM_ID_PATTERN = /^[A-Z0-9]{10}$/;
const SHA256_FINGERPRINT_PATTERN = /^[0-9A-F]{2}(?::[0-9A-F]{2}){31}$/;

export function resolveAppleAppLinkTeamId(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  return environment.CITYWALK_APPLE_APP_LINK_TEAM_ID?.trim() || environment.CITYWALK_APPLE_TEAM_ID?.trim() || undefined;
}

export function buildAppleAppSiteAssociation(teamId = resolveAppleAppLinkTeamId()) {
  const normalizedTeamId = teamId?.trim().toUpperCase();
  // Fail closed on a malformed Team ID rather than publishing an unusable appID.
  if (!normalizedTeamId || !APPLE_TEAM_ID_PATTERN.test(normalizedTeamId)) return undefined;

  const appId = `${normalizedTeamId}.${CITYWALK_IOS_BUNDLE_IDENTIFIER}`;
  return {
    applinks: {
      apps: [],
      details: [
        {
          appID: appId,
          // `/preview/*` opens signed draft previews (#535); no other web path is claimed.
          paths: ["/open/*/*", "/preview/*"],
        },
      ],
    },
  } as const;
}

export function buildAndroidAssetLinks(
  fingerprints = process.env.CITYWALK_ANDROID_APP_LINK_SHA256_CERT_FINGERPRINTS,
) {
  const values = fingerprints
    ?.split(",")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);

  // Fail closed on any malformed fingerprint rather than publishing a file
  // that Android verification would silently reject.
  if (!values?.length || !values.every((value) => SHA256_FINGERPRINT_PATTERN.test(value))) return undefined;

  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: CITYWALK_ANDROID_PACKAGE,
        sha256_cert_fingerprints: [...new Set(values)],
      },
    },
  ] as const;
}
