import { isDeepStrictEqual } from "node:util";

import type { ContentTagRow, PlaceLocalizationRow, PlaceRow } from "@/db/schema";
import { CmsValidationError, validatePlaceInput, type PlaceInput } from "@/lib/admin/content/validation";
import type { PlacePracticalInfo } from "@/lib/content/practicalInfo";

export type PartnerPlaceRecord = PlaceRow extends infer Row
  ? Omit<Row, "tags"> & Readonly<{ localizations: readonly PlaceLocalizationRow[]; tags: readonly ContentTagRow[] }>
  : never;

const PRACTICAL_FIELDS = ["address", "phone", "website", "admissionPrice", "openingHours", "openingHoursNote"] as const;

export function slugFromName(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}

/** "53.8662, 10.6797" as copied from a map app. */
function coordinates(value: unknown): { latitude: number; longitude: number } {
  const match = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(String(value ?? ""));
  if (!match) throw new CmsValidationError(["Location must look like 53.8662, 10.6797."]);
  return { latitude: Number(match[1]), longitude: Number(match[2]) };
}

/**
 * Builds the CMS input from the fields a partner may set. Editorial fields
 * (slug, tags, must-see, status, verification dates, narration, facts) always
 * come from the stored place, whatever the request contains.
 */
export function partnerPlaceInput(
  fields: Readonly<Record<string, unknown>>,
  cityId: number,
  current: PartnerPlaceRecord | undefined,
): PlaceInput {
  const text = (key: string) => typeof fields[key] === "string" ? (fields[key] as string).trim() : "";
  const localization = current?.localizations.find(({ locale }) => locale === text("locale"));
  const input = validatePlaceInput({
    cityId,
    slug: current?.slug ?? slugFromName(text("name")),
    category: text("category") as PlaceInput["category"],
    ...coordinates(fields.coordinates),
    durationMinutes: Number(text("durationMinutes")),
    environment: text("environment") as PlaceInput["environment"],
    pricing: text("pricing") as PlaceInput["pricing"],
    status: current?.status ?? undefined,
    season: current?.season ?? undefined,
    statusVerifiedAt: current?.statusVerifiedAt ?? undefined,
    visitNoteVerifiedAt: current?.visitNoteVerifiedAt ?? undefined,
    visitNoteValidUntil: current?.visitNoteValidUntil ?? undefined,
    image: current?.image ?? undefined,
    // Raw strings; validatePlaceInput parses and checks them.
    practicalInfo: Object.fromEntries(PRACTICAL_FIELDS.map((key) => [key, text(key)])) as unknown as PlacePracticalInfo,
    practicalInfoVerifiedAt: current?.practicalInfoVerifiedAt ?? undefined,
    mustSee: current?.mustSee ?? false,
    practicalKind: current?.practicalKind ?? undefined,
    tagSlugs: current?.tags.map(({ slug }) => slug) ?? [],
    publicationStatus: current?.publicationStatus ?? "draft",
    localizations: [{
      locale: text("locale") as PlaceInput["localizations"][number]["locale"],
      name: text("name"),
      shortDescription: text("shortDescription"),
      description: text("description") || undefined,
      story: text("story") || undefined,
      visitNotes: localization?.visitNotes ?? undefined,
      facts: localization?.facts ?? [],
    }],
  });
  // New facts have not been checked by CITYWALK yet.
  return isDeepStrictEqual(input.practicalInfo ?? null, current?.practicalInfo ?? null)
    ? input
    : { ...input, practicalInfoVerifiedAt: undefined };
}
