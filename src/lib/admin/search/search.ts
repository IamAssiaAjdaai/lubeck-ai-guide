/**
 * Admin quick search over records the caller already filtered to the
 * viewer's scope. Pure: matching, ranking and limits only.
 */
type Localized = Readonly<{ locale: string; name?: string | null; title?: string | null }>;

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 80;
export const SEARCH_RESULT_LIMIT = 20;

export type SearchKind = "place" | "tour" | "media";
export type SearchResult = Readonly<{
  kind: SearchKind;
  id: number;
  title: string;
  detail: string;
  href: string;
}>;

export type SearchInput = Readonly<{
  cityNames: ReadonlyMap<number, string>;
  places: readonly Readonly<{ id: number; cityId: number; slug: string; publicationStatus: string; localizations: readonly Localized[] }>[];
  tours: readonly Readonly<{ id: number; cityId: number; slug: string; publicationStatus: string; localizations: readonly Localized[] }>[];
  media: readonly Readonly<{ id: number; cityId: number; originalFilename: string; kind: string; approvalStatus: string }>[];
}>;

/** Returns the normalized query, or null when it is too short to search. */
export function normalizeSearchQuery(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const query = raw.replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX_LENGTH);
  return query.length >= SEARCH_MIN_LENGTH ? query : null;
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** 0 = exact, 1 = prefix, 2 = word prefix, 3 = substring, null = no match. */
export function matchRank(query: string, candidates: readonly (string | null | undefined)[]): number | null {
  const q = fold(query);
  let best: number | null = null;
  for (const candidate of candidates) {
    if (!candidate) continue;
    const text = fold(candidate);
    const rank = text === q ? 0
      : text.startsWith(q) ? 1
        : text.split(/[\s\-_.]+/).some((word) => word.startsWith(q)) ? 2
          : text.includes(q) ? 3 : null;
    if (rank !== null && (best === null || rank < best)) best = rank;
  }
  return best;
}

function displayName(localizations: readonly Localized[], fallback: string): string {
  const pick = localizations.find(({ locale }) => locale === "en") ?? localizations[0];
  return pick?.name ?? pick?.title ?? fallback;
}

const statusLabel = (status: string) => status === "in_review" ? "In review" : `${status[0]?.toUpperCase() ?? ""}${status.slice(1)}`;

export function searchAdminContent(query: string, input: SearchInput): Readonly<{ results: readonly SearchResult[]; total: number }> {
  const scored: (SearchResult & { rank: number })[] = [];
  const city = (id: number) => input.cityNames.get(id);
  for (const place of input.places) {
    const cityName = city(place.cityId);
    if (!cityName) continue;
    const rank = matchRank(query, [place.slug, ...place.localizations.map(({ name }) => name)]);
    if (rank === null) continue;
    scored.push({ kind: "place", id: place.id, rank, title: displayName(place.localizations, place.slug),
      detail: `Place · ${cityName} · ${statusLabel(place.publicationStatus)}`, href: `/admin/places/${place.id}` });
  }
  for (const tour of input.tours) {
    const cityName = city(tour.cityId);
    if (!cityName) continue;
    const rank = matchRank(query, [tour.slug, ...tour.localizations.map(({ title, name }) => title ?? name)]);
    if (rank === null) continue;
    scored.push({ kind: "tour", id: tour.id, rank, title: displayName(tour.localizations, tour.slug),
      detail: `Walk · ${cityName} · ${statusLabel(tour.publicationStatus)}`, href: `/admin/tours/${tour.id}` });
  }
  for (const asset of input.media) {
    const cityName = city(asset.cityId);
    if (!cityName || asset.approvalStatus === "archived") continue;
    const rank = matchRank(query, [asset.originalFilename]);
    if (rank === null) continue;
    scored.push({ kind: "media", id: asset.id, rank, title: asset.originalFilename,
      detail: `Media · ${asset.kind} · ${cityName}`, href: `/admin/media/${asset.id}` });
  }
  const order: Record<SearchKind, number> = { place: 0, tour: 1, media: 2 };
  scored.sort((a, b) => a.rank - b.rank || order[a.kind] - order[b.kind] || a.title.localeCompare(b.title));
  return {
    results: scored.slice(0, SEARCH_RESULT_LIMIT).map(({ kind, id, title, detail, href }) => ({ kind, id, title, detail, href })),
    total: scored.length,
  };
}
