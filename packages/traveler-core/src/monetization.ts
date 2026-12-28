export const CITYWALK_PREMIUM_ENTITLEMENT = Object.freeze({
  scopeType: "feature" as const,
  scopeKey: "premium",
});

export const CITYWALK_CITY_PASS_72H = Object.freeze({
  lubeck: Object.freeze({
    citySlug: "lubeck",
    scopeType: "city" as const,
    scopeKey: "lubeck",
    packageIdentifier: "city_pass_72h",
    /** The id the app and server use for the pass. */
    productIdentifier: "com.citywalk.lubeck.pass72h.v2",
    /** Store ids: iOS sells the v2 product (the dev app owns the original id at Apple); Android keeps the original. */
    storeProductIdentifiers: Object.freeze(["com.citywalk.lubeck.pass72h.v2", "com.citywalk.lubeck.pass72h"]),
    durationHours: 72,
  }),
});

/**
 * Google Play subscriptions reach the app and the webhook as "<product>:<base plan>".
 * Apple products carry no suffix. Both name the same CITYWALK product.
 */
export function storeProductIdentifier(identifier: string): string {
  return identifier.split(":", 1)[0];
}

/** True when a store or RevenueCat product id (with or without a Google base plan) is the Lübeck City Pass. */
export function isLubeckCityPassStoreProduct(identifier: string): boolean {
  return (CITYWALK_CITY_PASS_72H.lubeck.storeProductIdentifiers as readonly string[]).includes(storeProductIdentifier(identifier));
}

export const CITYWALK_ACCESS_LEVELS = [
  "free",
  "city_pass",
  "premium",
] as const;

export type CitywalkAccessLevel = (typeof CITYWALK_ACCESS_LEVELS)[number];

export const CITYWALK_GUIDE_DAILY_LIMITS = Object.freeze({
  free: 3,
  paid: 20,
  /** Content of active partners, per traveler (#499). */
  partner: 20,
});
