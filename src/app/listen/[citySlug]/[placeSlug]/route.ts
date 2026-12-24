import { PublicContentNotFoundError } from "@/lib/content/errors";
import { getPublicCitySnapshot } from "@/lib/content/publicRepository.server";
import { LISTEN_HEADERS, renderListenMessage, renderListenPage } from "@/lib/listen/listenPage";
import { resolveListenStop } from "@/lib/listen/listenStop";
import { getPublicMediaDeliveryAsset } from "@/lib/media/publicMedia.server";
import { emitOperationalFailure } from "@/lib/operations/operationalEvent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The page must stay under 200 KB, and logos are delivered in original size. */
const MAX_LOGO_BYTES = 100_000;

/** Listening page for one published stop of an active partner (#493). */
export async function GET(
  request: Request,
  { params }: Readonly<{ params: Promise<{ citySlug: string; placeSlug: string }> }>,
): Promise<Response> {
  const { citySlug, placeSlug } = await params;
  const page = (html: string, status: number) => new Response(html, { status, headers: LISTEN_HEADERS });
  try {
    const stop = resolveListenStop(await getPublicCitySnapshot(citySlug), placeSlug, {
      lang: new URL(request.url).searchParams.get("lang"),
      acceptLanguage: request.headers.get("accept-language"),
    });
    if (!stop) throw new PublicContentNotFoundError();
    return page(renderListenPage(stop, { showLogo: await isSmallLogo(stop.partner.logo?.url) }), 200);
  } catch (error) {
    if (error instanceof PublicContentNotFoundError) {
      return page(renderListenMessage("Not available", "This audio guide is not available."), 404);
    }
    emitOperationalFailure({ category: "database", code: "DATABASE_CONNECT_FAILED", severity: "error", retryable: true });
    return page(renderListenMessage("Please try again", "The audio guide is temporarily unavailable."), 503);
  }
}

async function isSmallLogo(url: string | undefined): Promise<boolean> {
  const key = /^\/api\/media\/([^/?]+)$/.exec(url ?? "")?.[1];
  if (!key) return false;
  const asset = await getPublicMediaDeliveryAsset(decodeURIComponent(key)).catch(() => undefined);
  return asset !== undefined && asset.sizeBytes <= MAX_LOGO_BYTES;
}
