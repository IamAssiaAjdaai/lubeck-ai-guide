import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { and, eq } from "drizzle-orm";
import { LUBECK_PLACE_SLUGS } from "@/data/places";
import { closeDb, getDb } from "@/db/client";
import { citiesTable, placesTable, placeLocalizationsTable, placeRevisionsTable } from "@/db/schema";
import { updateCmsPlaceInTransaction } from "@/lib/admin/content/repository.server";
import { validatePlaceInput, type PlaceLocalizationInput } from "@/lib/admin/content/validation";

const locales = ["de", "en", "da", "es", "nl", "sv", "ar"] as const;
type Locale = typeof locales[number];
type Copy = Omit<PlaceLocalizationInput, "locale">;
type Batch = {
  places: Array<{
    slug: string;
    visitNoteValidUntil?: string;
    baseline: Partial<Record<Locale, Copy>>;
    proposed: Record<Locale, Copy>;
  }>;
};

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/citywalk_editorial_rehearsal" ||
    url.search ||
    process.env.NODE_ENV === "production"
  ) throw new Error("An isolated loopback citywalk_editorial_rehearsal database is required.");

  const [filename] = process.argv.slice(2);
  if (!filename) throw new Error("Provide the reviewed editorial batch JSON.");
  const batch: Batch = JSON.parse(await readFile(filename, "utf8"));
  const slugs = new Set(batch.places.map(({ slug }) => slug));
  if (batch.places.length !== 25 || !LUBECK_PLACE_SLUGS.every((slug) => slugs.has(slug))) {
    throw new Error("The batch must contain exactly the 25 canonical Lübeck slugs.");
  }

  await getDb().transaction(async (tx) => {
    const [city] = await tx.select().from(citiesTable).where(eq(citiesTable.slug, "lubeck"));
    if (!city) throw new Error("Lübeck is missing from the rehearsal database.");
    const places = await tx.select().from(placesTable).where(eq(placesTable.cityId, city.id))
      .orderBy(placesTable.id).for("update");
    if (places.length !== slugs.size || places.some(({ slug }) => !slugs.has(slug))) {
      throw new Error("The Lübeck place inventory differs from the batch.");
    }

    for (const place of places) {
      const row = batch.places.find(({ slug }) => slug === place.slug)!;
      const [currentRevision] = await tx.select({ id: placeRevisionsTable.id })
        .from(placeRevisionsTable)
        .where(and(eq(placeRevisionsTable.placeId, place.id), eq(placeRevisionsTable.isCurrent, true)));
      if (place.publicationStatus !== "published" || !currentRevision) {
        throw new Error("Expected an unedited published baseline for " + place.slug);
      }
      const current = await tx.select().from(placeLocalizationsTable)
        .where(eq(placeLocalizationsTable.placeId, place.id));
      for (const locale of locales) {
        const previous = current.find((value) => value.locale === locale);
        const expected = row.baseline[locale];
        const actual = previous && {
          name: previous.name,
          shortDescription: previous.shortDescription,
          description: previous.description ?? undefined,
          story: previous.story ?? undefined,
          visitNotes: previous.visitNotes ?? undefined,
          facts: previous.facts,
        };
        if (previous?.narrationScript || !isDeepStrictEqual(actual && normalize(actual), expected && normalize(expected))) {
          throw new Error("Existing localization differs from the reviewed baseline for " + place.slug + "/" + locale);
        }
      }
      const { id, tags, updatedAt, ...metadata } = place;
      const localizations = locales.map((locale) => {
        const proposed = row.proposed[locale];
        if (!proposed?.description?.trim() || !proposed.story?.trim() ||
          !proposed.narrationScript?.trim() || !proposed.visitNotes?.trim()) {
          throw new Error("Missing authored fields for " + place.slug + "/" + locale);
        }
        return { ...proposed, locale };
      });
      const input = validatePlaceInput({
        ...metadata,
        status: place.status ?? undefined,
        statusVerifiedAt: place.statusVerifiedAt ?? undefined,
        visitNoteVerifiedAt: place.visitNoteVerifiedAt ?? undefined,
        visitNoteValidUntil: row.visitNoteValidUntil ?? place.visitNoteValidUntil ?? undefined,
        image: place.image ?? undefined,
        practicalInfo: place.practicalInfo ?? undefined,
        practicalInfoVerifiedAt: place.practicalInfoVerifiedAt ?? undefined,
        practicalKind: place.practicalKind ?? undefined,
        tagSlugs: tags,
        localizations,
      });
      await updateCmsPlaceInTransaction(tx, id, input, "local-editorial-rehearsal", updatedAt.toISOString());
    }
  });
  console.log("Prepared 25 working drafts with 175 authored localizations. Existing published revisions retained.");
}

function normalize(copy: Copy) {
  return [copy.name, copy.shortDescription, copy.description, copy.story, copy.visitNotes, copy.facts];
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Editorial rehearsal failed.");
  process.exitCode = 1;
}).finally(closeDb);
