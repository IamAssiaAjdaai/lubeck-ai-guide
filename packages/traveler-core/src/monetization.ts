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
    productIdentifier: "com.citywalk.lubeck.pass72h.v2",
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
