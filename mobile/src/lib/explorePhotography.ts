import type { ImageSourcePropType } from "react-native";
import type { PublicMediaAttribution, PublicPlaceCard } from "./api/contracts";
import { selectImageUrl, selectPrimaryImageMedia } from "./releasePhotography";
import { cityHubBundledPhoto } from "./cityHubPhotography";

import { approvedLubeckPlaceArtwork } from "./lubeckPlaceArtwork";
import { lubeckSeasonalPhoto } from "./lubeckSeasonalPhotography";
import type { welcomePhotos } from "./welcomeCopy";

type PlacePhoto = Readonly<{
  source?: ImageSourcePropType;
  uri?: string;
  credit?: (typeof welcomePhotos)[number];
  contentPosition?: "top";
  creditId?: string;
  illustration?: true;
  attribution?: PublicMediaAttribution;
}>;

/** Public approved media or an explicitly credited matching asset; never borrow another POI's photo. */
export function explorePhotography(citySlug: string, place: PublicPlaceCard, variant: "card" | "detail" = "card", locale = "en"): PlacePhoto | undefined {
  const artwork = approvedLubeckPlaceArtwork(citySlug, place.slug);
  if (artwork) return { source: artwork[variant], contentPosition: artwork.contentPosition, creditId: artwork.creditId, illustration: artwork.illustration };
  const media = selectPrimaryImageMedia(place.media);
  const uri = selectImageUrl(media, undefined, undefined, variant);
  if (uri) return { uri, attribution: media?.attribution };
  if (citySlug === "lubeck" && place.status === "seasonal") return lubeckSeasonalPhoto(place.slug, locale);
  const bundled = cityHubBundledPhoto(citySlug, place.slug);
  return bundled ? { source: bundled.source, credit: bundled.credit } : undefined;
}
