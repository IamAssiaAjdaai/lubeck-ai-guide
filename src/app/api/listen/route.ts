import { clientNetwork } from "@/lib/auth/lifecycle/clientNetwork";
import { consumeDatabaseRateLimit } from "@/lib/databaseRateLimit.server";
import { isLocale } from "@/lib/i18n";
import { LISTEN_EVENTS, countListenEvent, findPartnerStop } from "@/lib/listen/partnerStop.server";

export const runtime = "nodejs";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Adds one to an anonymous monthly total (#493). The limiter keeps a keyed hash
 * of the network address for 48 hours, apart from the totals, as elsewhere.
 */
export async function POST(request: Request): Promise<Response> {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return reply(403);
  const raw = await request.text().catch(() => "");
  if (raw.length > 500) return reply(413);
  let body: Record<string, unknown>;
  try {
    body = Object(JSON.parse(raw));
  } catch {
    return reply(400);
  }
  const { city, place, locale } = body;
  const event = LISTEN_EVENTS.find((candidate) => candidate === body.event);
  if (typeof city !== "string" || !SLUG.test(city) || typeof place !== "string" || !SLUG.test(place) || !isLocale(locale) || !event) {
    return reply(400);
  }
  try {
    // High enough for a whole museum behind one network address.
    const limit = await consumeDatabaseRateLimit({
      scope: "partner-listen",
      identifier: clientNetwork(request.headers) ?? "unknown",
      maxRequests: 300,
      windowMs: 10 * 60_000,
    });
    if (!limit.success) return reply(429);
    const stop = await findPartnerStop(city, place);
    if (!stop) return reply(404);
    await countListenEvent(stop, event, locale);
    return reply(204);
  } catch {
    // Totals are useful, not critical: the page ignores this.
    return reply(503);
  }
}
