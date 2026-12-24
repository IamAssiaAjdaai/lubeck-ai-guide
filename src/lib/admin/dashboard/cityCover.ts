/**
 * Picks the image shown as a city's cover on Admin cards: the city's `hero`
 * attachment, else its `card` attachment, lowest position first. Only an
 * approved, uploaded, unarchived image whose rights are verified qualifies.
 */
export type CoverCandidate = Readonly<{
  cityId: number;
  purpose: string;
  position: number;
  locale: string;
  assetCityId: number;
  kind: string;
  approvalStatus: string;
  sourceType: string;
  objectKey: string | null;
  archived: boolean;
  rightsCleared: boolean;
}>;

const PURPOSE_RANK: Record<string, number> = { hero: 0, card: 1 };

export function isCoverEligible(candidate: CoverCandidate): boolean {
  return candidate.purpose in PURPOSE_RANK &&
    candidate.assetCityId === candidate.cityId &&
    candidate.kind === "image" &&
    candidate.approvalStatus === "approved" &&
    candidate.sourceType === "upload" &&
    Boolean(candidate.objectKey) &&
    !candidate.archived &&
    candidate.rightsCleared;
}

export function pickCityCovers<T extends CoverCandidate>(candidates: readonly T[]): Map<number, T> {
  const picked = new Map<number, T>();
  const sorted = candidates.filter(isCoverEligible).sort((a, b) =>
    PURPOSE_RANK[a.purpose]! - PURPOSE_RANK[b.purpose]! ||
    Number(a.locale !== "") - Number(b.locale !== "") ||
    a.position - b.position);
  for (const candidate of sorted) {
    if (!picked.has(candidate.cityId)) picked.set(candidate.cityId, candidate);
  }
  return picked;
}

/** City `hero` and `card` slots feed the city cover, so changing them is a city setting. */
export const CITY_COVER_PURPOSES: readonly string[] = ["hero", "card"];

export function isCityCoverSlot(entityType: string, purpose: string): boolean {
  return entityType === "city" && CITY_COVER_PURPOSES.includes(purpose);
}
