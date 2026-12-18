import "server-only";

import { and, eq, inArray } from "drizzle-orm";

import { getDb } from "@/db/client";
import { partnerListenCountsTable, placeLocalizationsTable, placeRevisionsTable, placesTable } from "@/db/schema";
import { isLocale, languages } from "@/lib/i18n";
import { requirePartner } from "@/lib/partners/access.server";
import { addTotals, currentMonth, lastMonth, readReportMonth, type PartnerReport, type PartnerReportRow } from "@/lib/partners/report";
import { requirePartnerView } from "@/lib/partners/service.server";

type Text = Readonly<{ locale: string; name: string }>;

/** Report of the signed-in partner. The partner never comes from the request. */
export async function getPortalReport(month: unknown) {
  const { partner } = await requirePartner();
  return { partner, report: await loadPartnerReport(partner.id, month) };
}

export async function getAuthorizedPartnerReport(id: number, month: unknown) {
  const partner = await requirePartnerView(id);
  return { partner, report: await loadPartnerReport(id, month) };
}

/** Callers authorize first. Totals stay with the partner who had the place then. */
export async function loadPartnerReport(partnerId: number, wantedMonth: unknown, now = new Date()): Promise<PartnerReport> {
  const db = getDb();
  const counts = partnerListenCountsTable;
  const month = readReportMonth(wantedMonth, now);
  const [used, totals] = await Promise.all([
    db.selectDistinct({ month: counts.month }).from(counts).where(eq(counts.partnerId, partnerId)),
    db.select().from(counts).where(and(eq(counts.partnerId, partnerId), eq(counts.month, `${month}-01`))),
  ]);
  const names = await publishedNames([...new Set(totals.map(({ placeId }) => placeId))]);

  const rows = new Map<string, { -readonly [Key in keyof PartnerReportRow]: PartnerReportRow[Key] }>();
  for (const { placeId, locale, event, count } of totals) {
    const key = `${placeId}:${locale}`;
    const row = rows.get(key) ?? {
      placeId, locale, name: names.get(placeId) ?? `Place ${placeId}`,
      language: isLocale(locale) ? languages[locale].nativeName : locale, scans: 0, plays: 0, completed: 0,
    };
    if (event === "scan") row.scans += count;
    else if (event === "play") row.plays += count;
    else if (event === "complete") row.completed += count;
    rows.set(key, row);
  }
  const sorted = [...rows.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "en") || a.placeId - b.placeId || b.plays - a.plays || b.scans - a.scans || a.locale.localeCompare(b.locale));
  return {
    month,
    months: [...new Set([currentMonth(now), lastMonth(now), month, ...used.map((row) => row.month.slice(0, 7))])].sort().reverse(),
    running: month === currentMonth(now),
    rows: sorted,
    total: addTotals(sorted),
  };
}

/** Approved names only: a place may have moved on to someone else's draft. */
async function publishedNames(placeIds: readonly number[]): Promise<ReadonlyMap<number, string>> {
  if (placeIds.length === 0) return new Map();
  const db = getDb();
  const [places, texts, revisions] = await Promise.all([
    db.select({ id: placesTable.id, slug: placesTable.slug, status: placesTable.publicationStatus }).from(placesTable).where(inArray(placesTable.id, [...placeIds])),
    db.select({ placeId: placeLocalizationsTable.placeId, locale: placeLocalizationsTable.locale, name: placeLocalizationsTable.name })
      .from(placeLocalizationsTable).where(inArray(placeLocalizationsTable.placeId, [...placeIds])),
    db.select({ placeId: placeRevisionsTable.placeId, snapshot: placeRevisionsTable.snapshot }).from(placeRevisionsTable)
      .where(and(inArray(placeRevisionsTable.placeId, [...placeIds]), eq(placeRevisionsTable.isCurrent, true))),
  ]);
  return new Map(places.map(({ id, slug, status }) => {
    const approved: readonly Text[] = revisions.find(({ placeId }) => placeId === id)?.snapshot.localizations
      ?? (status === "published" ? texts.filter(({ placeId }) => placeId === id) : []);
    const text = approved.find(({ locale }) => locale === "en") ?? approved.find(({ locale }) => locale === "de") ?? approved[0];
    return [id, text?.name ?? slug] as const;
  }));
}
