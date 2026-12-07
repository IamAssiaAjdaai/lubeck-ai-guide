import "server-only";

import {
  getPublicCitySnapshot,
  type PublicCitySnapshot,
} from "@/lib/content/publicRepository.server";
import {
  getContentSource,
  type ContentSource,
} from "@/lib/content/source";
import { GUIDE_KNOWLEDGE_SOURCE_LOCALE } from "@/lib/guideKnowledge.server";
import {
  getVerifiedKnowledgeProvider,
  type VerifiedKnowledgeProvider,
} from "@/lib/verifiedKnowledge.server";

type GuideEligibilityInput = Readonly<{
  citySlug: string;
  placeSlug: string;
  source?: ContentSource;
  snapshot?: PublicCitySnapshot;
  provider?: VerifiedKnowledgeProvider;
}>;

type CityGuideEligibilityInput = Readonly<{
  citySlug: string;
  source?: ContentSource;
  snapshot?: PublicCitySnapshot;
  provider?: VerifiedKnowledgeProvider;
}>;

export async function getGuideEligibility({
  citySlug,
  placeSlug,
  source = getContentSource(),
  snapshot,
  provider = getVerifiedKnowledgeProvider(source),
}: GuideEligibilityInput): Promise<boolean> {
  let publicSnapshot = snapshot;

  if (!publicSnapshot) {
    try {
      publicSnapshot = await getPublicCitySnapshot(citySlug, source);
    } catch {
      return false;
    }
  }

  if (
    publicSnapshot.city.slug !== citySlug ||
    !publicSnapshot.places.some((place) => place.slug === placeSlug)
  ) {
    return false;
  }

  let chunks;
  try {
    chunks = await provider.listVerifiedChunks({
      citySlug,
      placeSlug,
      locale: GUIDE_KNOWLEDGE_SOURCE_LOCALE,
    });
  } catch {
    return false;
  }

  return chunks.length > 0;
}

/**
 * City Chat is available only when the public city snapshot has at least one
 * verified knowledge chunk attached to a currently public place or seasonal
 * experience. This mirrors the grounding boundary used by cityGuidePrompt.
 */
export async function getCityGuideEligibility({
  citySlug,
  source = getContentSource(),
  snapshot,
  provider = getVerifiedKnowledgeProvider(source),
}: CityGuideEligibilityInput): Promise<boolean> {
  let publicSnapshot = snapshot;

  if (!publicSnapshot) {
    try {
      publicSnapshot = await getPublicCitySnapshot(citySlug, source);
    } catch {
      return false;
    }
  }

  if (publicSnapshot.city.slug !== citySlug) return false;

  const publicPlaceSlugs = [...new Set([
    ...publicSnapshot.places.map(({ slug }) => slug),
    ...(publicSnapshot.seasonalExperiences ?? []).map(({ slug }) => slug),
  ])];
  if (publicPlaceSlugs.length === 0) return false;

  try {
    const chunks = await provider.listVerifiedChunks({
      citySlug,
      placeSlugs: publicPlaceSlugs,
      locale: GUIDE_KNOWLEDGE_SOURCE_LOCALE,
    });
    const cityScopedChunks = chunks.filter((chunk) =>
      chunk.citySlug === citySlug &&
      publicPlaceSlugs.includes(chunk.placeSlug) &&
      chunk.locale === GUIDE_KNOWLEDGE_SOURCE_LOCALE
    );
    const trustedChunks = provider.filterCityCmsSources
      ? await provider.filterCityCmsSources(citySlug, cityScopedChunks)
      : cityScopedChunks;

    return trustedChunks.some((chunk) =>
      chunk.citySlug === citySlug &&
      publicPlaceSlugs.includes(chunk.placeSlug) &&
      chunk.locale === GUIDE_KNOWLEDGE_SOURCE_LOCALE
    );
  } catch {
    return false;
  }
}
