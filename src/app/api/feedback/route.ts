import { clientNetwork } from "@/lib/auth/lifecycle/clientNetwork";
import { feedbackRateLimit, parseFeedback, readFeedbackBody, storeFeedback } from "@/lib/appFeedback.server";

const headers = { "Cache-Control": "no-store" };

/**
 * Guest-first: no account is needed to send feedback. The caller's address is
 * only used (hashed, inside the rate limiter) to stop floods; it is never
 * stored with the message.
 */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Invalid request." }, { status: 415, headers });
  }
  const input = parseFeedback(await readFeedbackBody(request));
  if (!input) return Response.json({ error: "Invalid request." }, { status: 400, headers });

  // Without a platform address, callers share one limit rather than none.
  const ip = clientNetwork(request.headers) ?? "unknown";
  try {
    const limit = await feedbackRateLimit(ip);
    if (!limit.success) {
      return Response.json({ error: "Too many requests." }, {
        status: 429,
        headers: { ...headers, "Retry-After": String(Math.max(1, Math.ceil((limit.reset - Date.now()) / 1_000))) },
      });
    }
    await storeFeedback(input);
  } catch {
    // Rate limiter or database unavailable: fail closed, nothing is stored.
    return Response.json({ error: "Unavailable." }, { status: 503, headers });
  }
  return Response.json({ ok: true }, { status: 201, headers });
}
