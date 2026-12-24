import { mediaErrorResponse } from "@/lib/media/http.server";
import { MediaNotFoundError } from "@/lib/media/types";
import { getPortalPhotoUrl } from "@/lib/partners/portal.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Redirects to a short-lived private URL of the partner's own photo. */
export async function GET(_request: Request, { params }: Readonly<{ params: Promise<{ id: string }> }>): Promise<Response> {
  try {
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) throw new MediaNotFoundError();
    return new Response(null, {
      status: 302,
      headers: { location: await getPortalPhotoUrl(id), "cache-control": "private, no-store" },
    });
  } catch (error) {
    return mediaErrorResponse(error);
  }
}
