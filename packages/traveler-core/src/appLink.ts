/**
 * What `/open/:city/:slug?intent=…` opens (#497). Printed QR codes carry these
 * values, so an existing one must never be renamed or removed.
 */
export const APP_LINK_INTENTS = ["build_walk", "place", "tour"] as const;
export type AppLinkIntent = (typeof APP_LINK_INTENTS)[number];

export function readAppLinkIntent(value: unknown): AppLinkIntent | undefined {
  return APP_LINK_INTENTS.find((intent) => intent === value);
}
