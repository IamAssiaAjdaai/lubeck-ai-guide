import { lubeckPlaces } from "@/data/places";

const originalLubeckNames = new Map(
  lubeckPlaces.map(({ slug, content }) => [slug, content.de?.name] as const),
);

export function adminPlaceName(place: {
  slug: string;
  localizations?: readonly { locale: string; name: string | null }[];
}, citySlug?: string): string {
  const name = (locale: string) => place.localizations?.find(
    (entry) => entry.locale === locale,
  )?.name?.trim();
  return (citySlug === "lubeck" ? originalLubeckNames.get(place.slug) : undefined)
    || name("de") || name("en") || place.slug;
}
