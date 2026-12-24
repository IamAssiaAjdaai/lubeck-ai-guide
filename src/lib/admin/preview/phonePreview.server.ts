import "server-only";

import QRCode from "qrcode";

import { getCmsCity, getCmsPlace, getCmsTour } from "@/lib/admin/content/repository.server";
import { getAuthorizedCity, getAuthorizedPlace, getAuthorizedTour } from "@/lib/admin/content/service.server";
import {
  createPreviewToken,
  derivePreviewKey,
  verifyPreviewToken,
  type PreviewEntity,
} from "@/lib/admin/preview/previewToken";
import { getBetterAuthEnvironment } from "@/lib/auth/env";

const nowSeconds = () => Math.floor(Date.now() / 1000);

/**
 * Issues a phone preview link for one record. Authorization happens first,
 * with the same city-scoped check as the record's admin page.
 */
export async function issuePhonePreview(entity: PreviewEntity, id: number) {
  if (entity === "place") await getAuthorizedPlace(id);
  else if (entity === "tour") await getAuthorizedTour(id);
  else await getAuthorizedCity(id);
  const { secret, baseURL } = getBetterAuthEnvironment();
  const token = createPreviewToken(derivePreviewKey(secret), entity, id, nowSeconds());
  const url = new URL(`/preview/${token}`, baseURL).toString();
  // The QR encodes only this short-lived URL: no session, cookie or secret.
  const svg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 1 });
  return { url, svg, expiresInMinutes: 15 };
}

export type PhonePreviewContent = Readonly<{
  kind: PreviewEntity;
  cityName: string | null;
  status: string;
  title: string;
  shortDescription: string | null;
  sections: readonly Readonly<{ heading: string; body: string }>[];
  stops: readonly string[];
}>;

type Localized = Readonly<{ locale: string }>;
const pick = <T extends Localized>(rows: readonly T[]) =>
  rows.find(({ locale }) => locale === "en") ?? rows.find(({ locale }) => locale === "de") ?? rows[0];

/**
 * Resolves a token to a content-only view: no actor ids, workflow events,
 * sources, internal notes or authorization state.
 */
export async function loadPhonePreview(token: string): Promise<PhonePreviewContent | null> {
  let key: Buffer;
  try {
    key = derivePreviewKey(getBetterAuthEnvironment().secret);
  } catch {
    return null;
  }
  const grant = verifyPreviewToken(key, token, nowSeconds());
  if (!grant) return null;

  if (grant.entity === "place") {
    const place = await getCmsPlace(grant.id);
    if (!place) return null;
    const text = pick(place.localizations);
    return {
      kind: "place",
      cityName: place.city?.name ?? null,
      status: place.publicationStatus,
      title: text?.name ?? place.slug,
      shortDescription: text?.shortDescription ?? null,
      sections: [
        ["About", text?.description],
        ["Story", text?.story],
        ["Visit notes", text?.visitNotes],
      ].flatMap(([heading, body]) => (body ? [{ heading: heading!, body }] : [])),
      stops: [],
    };
  }
  if (grant.entity === "tour") {
    const tour = await getCmsTour(grant.id);
    if (!tour) return null;
    const text = pick(tour.localizations);
    const stopNames = await Promise.all(tour.stops.map(async ({ placeId }) => {
      const stop = await getCmsPlace(placeId);
      return stop ? pick(stop.localizations)?.name ?? stop.slug : `Place #${placeId}`;
    }));
    return {
      kind: "tour",
      cityName: tour.city?.name ?? null,
      status: tour.publicationStatus,
      title: text?.title ?? tour.slug,
      shortDescription: text?.shortDescription ?? null,
      sections: text?.description ? [{ heading: "About", body: text.description }] : [],
      stops: stopNames,
    };
  }
  const city = await getCmsCity(grant.id);
  if (!city) return null;
  const text = pick(city.localizations) as (Localized & { name?: string; shortDescription?: string | null; description?: string | null }) | undefined;
  return {
    kind: "city",
    cityName: city.name,
    status: city.publicationStatus,
    title: text?.name ?? city.name,
    shortDescription: text?.shortDescription ?? null,
    sections: text?.description ? [{ heading: "About", body: text.description }] : [],
    stops: [],
  };
}
