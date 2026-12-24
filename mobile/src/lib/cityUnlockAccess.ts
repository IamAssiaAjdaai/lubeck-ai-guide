import { t } from "@citywalk/i18n";
import { CITYWALK_CITY_PASS_72H } from "@citywalk/traveler-core";
import { citywalkApi } from "./api/instance";
import { nativeAuthClient } from "./auth/client";

export type CityUnlockTier = "free" | "city_pass" | "premium";

export type CityUnlockAccess = Readonly<{
  active: boolean;
  tier: CityUnlockTier;
  /** End of the City Pass, in milliseconds. */
  expiresAt?: number;
}>;

export async function readCityUnlockAccess(
  citySlug: string,
  expectedAccount?: string,
): Promise<CityUnlockAccess> {
  const cityPass = citySlug === "lubeck" ? CITYWALK_CITY_PASS_72H.lubeck : undefined;
  if (!cityPass) return { active: false, tier: "free" };
  const before = await nativeAuthClient.getSession();
  if (before.error || before.data?.user.id !== expectedAccount) throw new Error("account-changed");
  if (!expectedAccount) return { active: false, tier: "free" };
  const response = await citywalkApi.fetchAuthenticated(`/api/commerce/city-unlock/${encodeURIComponent(citySlug)}`, {
    headers: { "X-Citywalk-Account": expectedAccount },
  });
  if (!response.ok) throw new Error("access-unavailable");
  const value = await response.json();
  const after = await nativeAuthClient.getSession();
  if (after.error || after.data?.user.id !== expectedAccount) throw new Error("account-changed");
  if (
    value.citySlug !== citySlug ||
    value.scopeType !== cityPass.scopeType ||
    value.scopeKey !== cityPass.scopeKey ||
    !["free", "city_pass", "premium"].includes(value.tier) ||
    typeof value.active !== "boolean"
  ) throw new Error("access-unavailable");
  const expiresAt = typeof value.expiresAt === "string" ? Date.parse(value.expiresAt) : NaN;
  return {
    active: value.active, tier: value.tier as CityUnlockTier,
    ...(Number.isFinite(expiresAt) ? { expiresAt } : {}),
  };
}

/** The pass ends at a moment, so the traveler's own clock and time zone are shown. */
export function cityPassEndLabel(expiresAt: number, locale: string): string {
  return t(locale as Parameters<typeof t>[0], "cityPass.activeUntil", {
    date: new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(expiresAt),
  });
}

export async function readCityUnlock(citySlug: string, expectedAccount?: string): Promise<boolean> {
  return (await readCityUnlockAccess(citySlug, expectedAccount)).active;
}
