/**
 * Practical place facts (#514). Optional, structured, validated on the server.
 * Opening hours are weekly ranges plus a free-text note for exceptions.
 */
export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const PRACTICAL_KINDS = ["atm", "parking", "toilets", "tourist_information"] as const;
export type PracticalKind = (typeof PRACTICAL_KINDS)[number];

export type OpeningRange = Readonly<{ day: Weekday; opens: string; closes: string }>;

export type PlacePracticalInfo = Readonly<{
  address?: string;
  phone?: string;
  website?: string;
  admissionPrice?: string;
  openingHours?: readonly OpeningRange[];
  openingHoursNote?: string;
}>;

export class PracticalInfoError extends Error {}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const PHONE = /^\+?[0-9 ()./-]{5,30}$/;

function text(value: unknown, field: string, max: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw new PracticalInfoError(`${field} must be text.`);
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > max) throw new PracticalInfoError(`${field} must be at most ${max} characters.`);
  return trimmed;
}

/**
 * Parses "Mon 10:00-18:00" style lines (one per line; "Mon-Fri" ranges and
 * several ranges per day such as "Sat 10:00-13:00, 14:00-17:00" allowed).
 */
export function parseOpeningHours(source: string): OpeningRange[] {
  const ranges: OpeningRange[] = [];
  for (const [index, raw] of source.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const match = /^([A-Za-z]{3})(?:\s*-\s*([A-Za-z]{3}))?\s+(.+)$/.exec(line);
    if (!match) throw new PracticalInfoError(`Opening hours line ${index + 1} must look like "Mon-Fri 10:00-18:00".`);
    const from = WEEKDAYS.indexOf(match[1]!.toLowerCase() as Weekday);
    const to = match[2] ? WEEKDAYS.indexOf(match[2].toLowerCase() as Weekday) : from;
    if (from < 0 || to < 0 || to < from) throw new PracticalInfoError(`Opening hours line ${index + 1} has an unknown day range.`);
    for (const span of match[3]!.split(",")) {
      const [opens, closes] = span.trim().split(/\s*-\s*/);
      if (!opens || !closes || !TIME.test(opens) || !TIME.test(closes) || closes <= opens) {
        throw new PracticalInfoError(`Opening hours line ${index + 1} needs times like 10:00-18:00, closing after opening.`);
      }
      for (let day = from; day <= to; day += 1) ranges.push({ day: WEEKDAYS[day]!, opens, closes });
    }
  }
  return ranges;
}

export function formatOpeningHours(ranges: readonly OpeningRange[] | undefined): string {
  if (!ranges?.length) return "";
  const byDay = new Map<Weekday, string[]>();
  for (const { day, opens, closes } of ranges) byDay.set(day, [...(byDay.get(day) ?? []), `${opens}-${closes}`]);
  const label = (day: Weekday) => day[0]!.toUpperCase() + day.slice(1);
  const lines: string[] = [];
  let start: Weekday | null = null;
  let prev: Weekday | null = null;
  const flush = () => { if (start && prev) lines.push(`${label(start)}${start === prev ? "" : `-${label(prev)}`} ${byDay.get(start)!.join(", ")}`); };
  for (const day of WEEKDAYS) {
    const value = byDay.get(day)?.join(", ");
    if (value && start && prev && WEEKDAYS.indexOf(day) === WEEKDAYS.indexOf(prev) + 1 && byDay.get(start)!.join(", ") === value) { prev = day; continue; }
    flush();
    start = value ? day : null;
    prev = value ? day : null;
  }
  flush();
  return lines.join("\n");
}

export function validatePracticalInfo(value: Readonly<Record<string, unknown>>): PlacePracticalInfo | undefined {
  const website = text(value.website, "website", 500);
  if (website) {
    let url: URL | null = null;
    try { url = new URL(website); } catch { /* handled below */ }
    if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) throw new PracticalInfoError("website must be an HTTP or HTTPS link.");
  }
  const phone = text(value.phone, "phone", 30);
  if (phone && !PHONE.test(phone)) throw new PracticalInfoError("phone may contain digits, spaces, + ( ) . / - only.");
  const hoursSource = text(value.openingHours, "openingHours", 2_000);
  const info: PlacePracticalInfo = {
    ...(text(value.address, "address", 300) ? { address: text(value.address, "address", 300) } : {}),
    ...(phone ? { phone } : {}),
    ...(website ? { website } : {}),
    ...(text(value.admissionPrice, "admissionPrice", 200) ? { admissionPrice: text(value.admissionPrice, "admissionPrice", 200) } : {}),
    ...(hoursSource ? { openingHours: parseOpeningHours(hoursSource) } : {}),
    ...(text(value.openingHoursNote, "openingHoursNote", 500) ? { openingHoursNote: text(value.openingHoursNote, "openingHoursNote", 500) } : {}),
  };
  return Object.keys(info).length ? info : undefined;
}

export function validatePracticalKind(value: unknown): PracticalKind | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (!PRACTICAL_KINDS.includes(value as PracticalKind)) throw new PracticalInfoError("practicalKind is not a known kind.");
  return value as PracticalKind;
}
