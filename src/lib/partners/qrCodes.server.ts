import "server-only";

import { and, eq, isNotNull, ne, or } from "drizzle-orm";
import QRCode from "qrcode";

import { getDb } from "@/db/client";
import { citiesTable, placeRevisionsTable, placesTable, toursTable } from "@/db/schema";
import { buildContentQrUrl } from "@/lib/nativeAppHandoff";

export type ContentQrCode = Readonly<{ url: string; svg: string; fileName: string }>;
export type PartnerQrCodes = Readonly<{
  places: ReadonlyMap<number, ContentQrCode>;
  tours: ReadonlyMap<number, ContentQrCode>;
}>;

/**
 * QR codes for the published places and walks of one partner (#497). Drafts get
 * none, so nobody prints a code that opens nothing. Callers authorize first.
 */
export async function loadPartnerQrCodes(partnerId: number): Promise<PartnerQrCodes> {
  const db = getDb();
  const [places, tours] = await Promise.all([
    db.select({ id: placesTable.id, slug: placesTable.slug, citySlug: citiesTable.slug }).from(placesTable)
      .innerJoin(citiesTable, eq(placesTable.cityId, citiesTable.id))
      .leftJoin(placeRevisionsTable, and(eq(placeRevisionsTable.placeId, placesTable.id), eq(placeRevisionsTable.isCurrent, true)))
      .where(and(
        eq(placesTable.partnerId, partnerId),
        eq(citiesTable.publicationStatus, "published"),
        ne(placesTable.publicationStatus, "archived"),
        or(eq(placesTable.publicationStatus, "published"), isNotNull(placeRevisionsTable.id)),
      )),
    db.select({ id: toursTable.id, slug: toursTable.slug, citySlug: citiesTable.slug }).from(toursTable)
      .innerJoin(citiesTable, eq(toursTable.cityId, citiesTable.id))
      .where(and(
        eq(toursTable.partnerId, partnerId),
        eq(citiesTable.publicationStatus, "published"),
        eq(toursTable.publicationStatus, "published"),
      )),
  ]);
  const codes = async (rows: typeof places, intent: "place" | "tour") => new Map(await Promise.all(
    rows.map(async ({ id, slug, citySlug }) => {
      const url = buildContentQrUrl({ citySlug, slug, intent });
      // Margin 4 is the quiet zone printed codes need to be scanned reliably.
      const svg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 4 });
      return [id, { url, svg, fileName: `citywalk-${citySlug}-${slug}.svg` }] as const;
    }),
  ));
  return { places: await codes(places, "place"), tours: await codes(tours, "tour") };
}
