import { getCityGuideEligibility, getGuideEligibility } from "@/lib/guideEligibility.server";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const citySlug = searchParams.get("citySlug")?.trim() ?? "";
  const placeSlug = searchParams.get("placeSlug")?.trim() ?? "";
  const scopes = searchParams.getAll("scope");
  const scope = scopes[0];
  const cityScope = scope === "city";
  const placeScope = scope === "place" || scopes.length === 0;

  if (
    !SLUG_PATTERN.test(citySlug) ||
    scopes.length > 1 ||
    (!cityScope && !placeScope) ||
    (cityScope && searchParams.has("placeSlug")) ||
    (placeScope && !SLUG_PATTERN.test(placeSlug))
  ) {
    return Response.json(
      { error: "Valid city and place slugs are required." },
      { status: 400 },
    );
  }

  const eligible = cityScope
    ? await getCityGuideEligibility({ citySlug })
    : await getGuideEligibility({ citySlug, placeSlug });
  return Response.json(
    { eligible },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
