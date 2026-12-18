import { CmsContentNotFoundError } from "@/lib/admin/content/repository.server";
import { assertTrustedMutationOrigin, mediaErrorResponse } from "@/lib/media/http.server";
import { MediaNotFoundError } from "@/lib/media/types";
import { finalizePortalUpload } from "@/lib/partners/portal.server";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: Readonly<{ params: Promise<{ id: string }> }>): Promise<Response> {
  try {
    assertTrustedMutationOrigin(request);
    const id = positiveId((await params).id);
    const body = (await request.json().catch(() => undefined)) as { placeId?: unknown } | undefined;
    const placeId = body?.placeId === undefined ? undefined : positiveId(body.placeId);
    return Response.json(await finalizePortalUpload(id, placeId));
  } catch (error) {
    return mediaErrorResponse(error instanceof CmsContentNotFoundError ? new MediaNotFoundError("Place") : error);
  }
}

function positiveId(value: unknown): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) throw new MediaNotFoundError();
  return id;
}
