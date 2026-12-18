/**
 * Locale-aware units and decimals (#501). Hand-built strings such as
 * `toFixed(1) + " km"` showed "0.1 km" in German instead of "0,1 km" and
 * Latin "min"/"h" in Arabic.
 */
function unit(locale: string, raw: number, name: "meter" | "kilometer" | "minute" | "hour", maximumFractionDigits = 0): string {
  // Hermes on iOS ignores maximumFractionDigits with style "unit" and printed
  // "2,262 km", so the value is rounded here before Intl sees it.
  const factor = 10 ** maximumFractionDigits;
  const value = Math.round(raw * factor) / factor;
  try {
    return new Intl.NumberFormat(locale, { style: "unit", unit: name, unitDisplay: "short", maximumFractionDigits }).format(value);
  } catch {
    const short = { meter: "m", kilometer: "km", minute: "min", hour: "h" }[name];
    return `${Number(value.toFixed(maximumFractionDigits))} ${short}`;
  }
}

/** A whole number in the locale's digits and grouping, for `{minutes}`-style templates. */
export function formatCount(value: number, locale: string): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  try { return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(safe); } catch { return String(safe); }
}

/** Kilometres with one decimal, e.g. "2.4 km" / "2,4 km". Used for walk totals. */
export function formatKilometers(meters: number, locale: string): string {
  const safe = Math.max(0, Number.isFinite(meters) ? meters : 0);
  return unit(locale, safe / 1000, "kilometer", 1);
}

/** Metres below 1 km, then kilometres with at most one decimal. */
export function formatWalkDistance(meters: number, locale: string): string {
  const safe = Math.max(0, Number.isFinite(meters) ? meters : 0);
  return safe < 1000 ? unit(locale, Math.round(safe), "meter") : unit(locale, safe / 1000, "kilometer", 1);
}

/** Minutes below an hour, then hours and minutes. */
export function formatWalkDuration(minutes: number, locale: string): string {
  const safe = Math.max(0, Math.round(Number.isFinite(minutes) ? minutes : 0));
  if (safe < 60) return unit(locale, safe, "minute");
  const hours = Math.floor(safe / 60);
  const remainder = safe % 60;
  return remainder ? `${unit(locale, hours, "hour")} ${unit(locale, remainder, "minute")}` : unit(locale, hours, "hour");
}
