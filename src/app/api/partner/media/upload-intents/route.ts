import { assertTrustedMutationOrigin, mediaErrorResponse } from "@/lib/media/http.server";
import { MediaValidationError } from "@/lib/media/types";
import { createPortalUpload } from "@/lib/partners/portal.server";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    assertTrustedMutationOrigin(request);
    const body: unknown = await request.json().catch(() => null);
    if (typeof body !== "object" || body === null) throw new MediaValidationError("Upload request is invalid.");
    return Response.json(await createPortalUpload(body as Record<string, unknown>), { status: 201 });
  } catch (error) {
    return mediaErrorResponse(error);
  }
}
