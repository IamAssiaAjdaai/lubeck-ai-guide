export type SeasonalWindow = Readonly<{
  startDate: string;
  endDate: string;
  closedDates?: readonly string[];
  weeklyHours?: Hours;
  dateHours?: Hours;
}>;

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseSeasonalWindow(value: unknown): SeasonalWindow | undefined {
  if (!value || typeof value !== "object") return;
  const { startDate, endDate, closedDates, weeklyHours, dateHours } = value as Record<string, unknown>;
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) return;
  if (closedDates !== undefined && (!Array.isArray(closedDates) ||
    !closedDates.every((date) => validDate(date) && date >= startDate && date <= endDate))) return;
  const weekly = parseHours(weeklyHours, key => seasonWeekdays.some(day => day === key));
  const overrides = parseHours(dateHours, key => validDate(key) && key >= startDate && key <= endDate);
  if ((weeklyHours !== undefined && !weekly) || (dateHours !== undefined && !overrides)) return;
  return { startDate, endDate, ...(weekly ? { weeklyHours: weekly } : {}),
    ...(overrides ? { dateHours: overrides } : {}), ...(closedDates ? { closedDates: [...new Set(closedDates as string[])].sort() } : {}) };
}

export function localSeasonDate(timezone: string | null | undefined, now: Date): string | undefined {
  if (!timezone) return;
  try {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: timezone, calendar: "iso8601", numberingSystem: "latn",
      year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(now);
    const find = (name: string) => parts.find(({ type }) => type === name)?.value;
    return [find("year"), find("month"), find("day")].join("-");
  } catch {
    return;
  }
}

export const seasonWeekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
type Hours = Readonly<Partial<Record<string, string>>>;

function parseHours(value: unknown, validKey: (key: string) => boolean): Hours | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const entries = Object.entries(value);
  if (!entries.every(([key, range]) => {
    if (!validKey(key) || typeof range !== "string") return false;
    const match = /^((?:[01]\d|2[0-3]):[0-5]\d)-((?:[01]\d|2[0-3]):[0-5]\d|24:00)$/.exec(range);
    return Boolean(match && match[1] < match[2]);
  })) return;
  return Object.fromEntries(entries);
}

export function seasonalStatus(window: unknown, timezone: string | null | undefined, now: Date):
  "upcoming" | "open" | "closed" | "expired" | "unavailable" {
  const valid = parseSeasonalWindow(window);
  const date = localSeasonDate(timezone, now);
  if (!valid || !date) return "unavailable";
  if (date < valid.startDate) return "upcoming";
  if (date > valid.endDate) return "expired";
  const range = seasonalHoursOn(valid, date);
  if (!range) return "closed";
  const clock = localClock(timezone!, now);
  const [opens, closes] = range.split("-");
  return clock >= opens && clock < closes ? "open" : "closed";
}

export function publishedSeasonHours(window: unknown, date: string | undefined) {
  const valid = parseSeasonalWindow(window);
  if (!valid || !date || date < valid.startDate || date > valid.endDate) return;
  return seasonalHoursOn(valid, date);
}

function seasonalHoursOn(season: SeasonalWindow, date: string) {
  if (season.closedDates?.includes(date)) return;
  const weekday = seasonWeekdays[new Date(date + "T00:00:00Z").getUTCDay()];
  return season.dateHours?.[date] ?? season.weeklyHours?.[weekday];
}

function localClock(timezone: string, now: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(now);
}

export function nextSeasonOpening(window: unknown, timezone: string | null | undefined, now: Date) {
  if (!timezone) return;
  const season = parseSeasonalWindow(window);
  const today = localSeasonDate(timezone, now);
  if (!season || !today || today > season.endDate || seasonalStatus(season, timezone, now) === "open") return;
  const clock = localClock(timezone, now);
  const day = new Date((today < season.startDate ? season.startDate : today) + "T00:00:00Z");
  // Limit the displayed forecast to the first two weeks of the applicable schedule.
  for (let offset = 0; offset < 14; offset++, day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10);
    if (date > season.endDate) return;
    const time = seasonalHoursOn(season, date)?.split("-")[0];
    if (time && (date !== today || time > clock)) return { date, time };
  }
}

/** A renovation record can carry its remaining confirmed opening schedule.
 * Outside the schedule, keep the permanent place visible and its interior unavailable.
 */
export function resolvePlaceOpening<T extends { status?: string; season?: unknown }>(
  place: T, timezone: string | null | undefined, now: Date,
): T | (Omit<T, "status"> & { status: "open" }) {
  if (place.status !== "renovation" || seasonalStatus(place.season, timezone, now) !== "open") return place;
  return { ...place, status: "open" };
}
