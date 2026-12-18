import { WEEKDAYS, type PracticalKind, type Weekday } from "../../../packages/traveler-core/src/practicalInfo";
import { localSeasonDate, seasonWeekdays } from "../../../packages/traveler-core/src/seasonalWindow";
import { t as translate } from "@citywalk/i18n";
import type { NativeLocale } from "./api/contracts";

export const practicalKindIcons = {
  atm: { ios: "banknote", android: "local_atm" },
  parking: { ios: "parkingsign", android: "local_parking" },
  toilets: { ios: "toilet", android: "wc" },
  tourist_information: { ios: "info.circle", android: "info" },
} as const satisfies Record<PracticalKind, { ios: string; android: string }>;

export function practicalKindLabel(locale: NativeLocale, kind: PracticalKind) {
  return translate(locale, `practical.${kind}`);
}

/** Weekday in the city's own timezone, so "today" is right for travelers abroad. */
export function cityWeekday(timezone: string | undefined, now: Date): Weekday | undefined {
  const date = localSeasonDate(timezone, now);
  return date ? seasonWeekdays[new Date(`${date}T00:00:00Z`).getUTCDay()] : undefined;
}

export function weekdayName(locale: string, day: Weekday) {
  // 2024-01-01 was a Monday.
  const date = new Date(Date.UTC(2024, 0, 1 + WEEKDAYS.indexOf(day)));
  return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(date);
}

/** Keeps times and phone numbers in reading order inside Arabic text. */
export function isolateLtr(value: string) {
  return `\u2066${value}\u2069`;
}

/** Opens the address in the platform maps app, biased to the published coordinates. */
export function addressMapsUrl(os: string, address: string, { lat, lng }: Readonly<{ lat: number; lng: number }>) {
  const query = encodeURIComponent(address);
  return os === "ios"
    ? `https://maps.apple.com/?q=${query}&ll=${lat},${lng}`
    : `geo:${lat},${lng}?q=${query}`;
}

export function websiteLabel(url: string) {
  return new URL(url).hostname.replace(/^www\./, "");
}
