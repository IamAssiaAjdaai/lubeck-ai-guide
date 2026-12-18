import { loadPhonePreview } from "@/lib/admin/preview/phonePreview.server";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

/**
 * Draft preview for the native app (#535). Same token check and content-only
 * view as the web page `/preview/[token]`. The token travels in the body so it
 * stays out of request URLs, and the response is never cached.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  if (typeof body?.token !== "string") {
    return Response.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  try {
    const preview = await loadPhonePreview(body.token);
    return preview
      ? Response.json({ preview }, { headers: NO_STORE })
      : Response.json({ error: "This preview link has expired." }, { status: 410, headers: NO_STORE });
  } catch {
    // Never echo the error: it must not reveal the record or the token.
    return Response.json({ error: "Preview is temporarily unavailable." }, { status: 503, headers: NO_STORE });
  }
}
