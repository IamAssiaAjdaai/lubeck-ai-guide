import { cityPassContentResponse } from "@/lib/commerce/cityPassContent.server";
import { PublicContentNotFoundError } from "@/lib/content/errors";
import { getPublicCitySnapshot } from "@/lib/content/publicRepository.server";

export const dynamic = "force-dynamic";

/** Stops of a published walk, for City Pass holders. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ citySlug: string; tourSlug: string }> },
): Promise<Response> {
  const { citySlug, tourSlug } = await params;
  return cityPassContentResponse(request, citySlug, async () => {
    try {
      const tour = (await getPublicCitySnapshot(citySlug)).tours.find(({ slug }) => slug === tourSlug);
      return tour && { citySlug, slug: tour.slug, stops: tour.stops };
    } catch (error) {
      if (error instanceof PublicContentNotFoundError) return undefined;
      throw error;
    }
  });
}
