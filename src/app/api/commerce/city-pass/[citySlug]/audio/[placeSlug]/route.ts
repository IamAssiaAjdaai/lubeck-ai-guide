import { cityPassContentResponse } from "@/lib/commerce/cityPassContent.server";
import { getPremiumPlaceAudio } from "@/lib/commerce/premiumMedia.server";
import { isLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/** Where a City Pass holder's app finds the audio of a place in one language. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ citySlug: string; placeSlug: string }> },
): Promise<Response> {
  const { citySlug, placeSlug } = await params;
  const locale = new URL(request.url).searchParams.get("locale");
  if (!isLocale(locale)) return Response.json({ error: "UNSUPPORTED_LOCALE" }, { status: 400 });
  return cityPassContentResponse(request, citySlug, async () => {
    const audio = await getPremiumPlaceAudio(citySlug, placeSlug, locale);
    return audio && {
      url: audio.src, locale: audio.locale,
      ...(audio.durationSeconds === undefined ? {} : { durationSeconds: audio.durationSeconds }),
    };
  });
}
