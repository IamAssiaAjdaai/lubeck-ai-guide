import "server-only";

import { getAuth } from "@/lib/auth/server";
import { resolveCitywalkPaidAccess } from "@/lib/commerce/premiumAccess.server";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/**
 * Answers a request for City Pass content. The session and the entitlement
 * decide on the server, before the content is read.
 */
export async function cityPassContentResponse(
  request: Request,
  citySlug: string,
  load: () => Promise<object | undefined>,
): Promise<Response> {
  try {
    const session = await getAuth().api.getSession({ headers: request.headers });
    const access = await resolveCitywalkPaidAccess({ userId: session?.user.id, citySlug });
    if (access.tier === "free") return json({ error: "CITY_PASS_REQUIRED" }, 403);
    const content = await load();
    return content ? json(content) : json({ error: "NOT_FOUND" }, 404);
  } catch {
    return json({ error: "ACCESS_UNAVAILABLE" }, 503);
  }
}
