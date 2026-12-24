import type { PublicTourStop } from "./api/contracts";
import { parseTourStops } from "./api/contracts";
import { citywalkApi } from "./api/instance";
import { nativeAuthClient } from "./auth/client";

/** `undefined` means the server found no active City Pass for this account. */
async function readCityPassContent(path: string): Promise<Record<string, unknown> | undefined> {
  const response = await citywalkApi.fetchAuthenticated(path);
  if (response.status === 403) return undefined;
  if (!response.ok) throw new Error("access-unavailable");
  return await response.json() as Record<string, unknown>;
}

export async function loadCityPassStops(citySlug: string, tourSlug: string): Promise<readonly PublicTourStop[] | undefined> {
  const value = await readCityPassContent(
    `/api/commerce/city-pass/${encodeURIComponent(citySlug)}/walks/${encodeURIComponent(tourSlug)}`);
  return value && parseTourStops(value.stops);
}

export type CityPassAudio = Readonly<{ url: string; headers: Record<string, string>; durationSeconds?: number }>;

export async function loadCityPassAudio(citySlug: string, placeSlug: string, locale: string): Promise<CityPassAudio | undefined> {
  const value = await readCityPassContent(
    `/api/commerce/city-pass/${encodeURIComponent(citySlug)}/audio/${encodeURIComponent(placeSlug)}?locale=${encodeURIComponent(locale)}`);
  if (!value) return undefined;
  // The session cookie is added below, so only this server's own media path is accepted.
  if (typeof value.url !== "string" || value.locale !== locale || !/^\/api\/commerce\/media\/[a-z0-9-]+$/i.test(value.url)) {
    throw new Error("access-unavailable");
  }
  const cookie = await nativeAuthClient.getCookie();
  return {
    url: citywalkApi.resolveUrl(value.url),
    headers: cookie ? { Cookie: cookie } : {},
    ...(typeof value.durationSeconds === "number" && value.durationSeconds > 0 ? { durationSeconds: value.durationSeconds } : {}),
  };
}
