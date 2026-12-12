export type SeasonalWindow = Readonly<{
  startDate: string;
  endDate: string;
  closedDates?: readonly string[];
}>;

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseSeasonalWindow(value: unknown): SeasonalWindow | undefined {
  if (!value || typeof value !== "object") return;
  const { startDate, endDate, closedDates } = value as Record<string, unknown>;
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) return;
  if (closedDates !== undefined && (!Array.isArray(closedDates) ||
    !closedDates.every((date) => validDate(date) && date >= startDate && date <= endDate))) return;
  return { startDate, endDate, ...(closedDates ? { closedDates: [...new Set(closedDates as string[])].sort() } : {}) };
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

export function isActiveSeason(window: unknown, date: string | undefined): boolean {
  const valid = parseSeasonalWindow(window);
  return Boolean(valid && date && date >= valid.startDate && date <= valid.endDate && !valid.closedDates?.includes(date));
}
