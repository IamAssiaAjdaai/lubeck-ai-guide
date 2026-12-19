import type { AppLinkIntent } from "@citywalk/traveler-core";

import {
  appendMarketingAttributionToPath,
  type MarketingAttribution,
} from "@/lib/marketingAttribution";

export const CITYWALK_APP_LINK_HOST = "getcitywalk.com";
export const CITYWALK_IOS_BUNDLE_IDENTIFIER = "com.citywalk.app";
export const CITYWALK_ANDROID_PACKAGE = "com.citywalk.app";

export function buildNativeAppHandoffPath({
  citySlug,
  marketingSlug,
  attribution,
  intent = "build_walk",
}: Readonly<{
  citySlug: string;
  marketingSlug: string;
  attribution: MarketingAttribution;
  intent?: AppLinkIntent;
}>): string {
  const path = `/open/${encodeURIComponent(cleanSegment(citySlug))}/${encodeURIComponent(cleanSegment(marketingSlug))}?intent=${intent}`;
  return appendMarketingAttributionToPath(path, attribution);
}

export function buildCitywalkSchemeUrl({
  citySlug,
  marketingSlug,
  attribution,
  intent = "build_walk",
}: Readonly<{
  citySlug: string;
  marketingSlug: string;
  attribution: MarketingAttribution;
  intent?: AppLinkIntent;
}>): string {
  const path = buildNativeAppHandoffPath({ citySlug, marketingSlug, attribution, intent });
  return `citywalk://${path.replace(/^\//, "")}`;
}

/** Printed on signs: it always points at production, whatever server made it. */
export function buildContentQrUrl({ citySlug, slug, intent }: Readonly<{
  citySlug: string;
  slug: string;
  intent: "place" | "tour";
}>): string {
  return `https://${CITYWALK_APP_LINK_HOST}${buildNativeAppHandoffPath({
    citySlug, marketingSlug: slug, intent, attribution: { source: "qr" },
  })}`;
}

export function approvedStoreUrl(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  if (!normalized) return undefined;

  try {
    const url = new URL(normalized);
    if (url.protocol !== "https:" || url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function cleanSegment(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!normalized || !/^[a-z0-9-]+$/.test(normalized)) {
    throw new Error("CITYWALK native handoff requires a safe route segment.");
  }
  return normalized;
}
