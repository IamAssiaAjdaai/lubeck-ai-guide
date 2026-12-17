/**
 * "Report a problem" input rules (#517). Pure, so the server action and the
 * tests share them. Only an Admin path and a few harmless filters are kept;
 * tokens, codes, emails and anything unknown are dropped.
 */
export const MAX_REPORT_MESSAGE = 2_000;
const SAFE_QUERY_KEYS = new Set(["city", "q", "status", "category", "kind", "locale", "language", "tab"]);
const SAFE_VALUE = /^[\p{L}\p{N} ._,:-]{1,80}$/u;

export class ProblemReportError extends Error {}

export function sanitizeReportPage(raw: unknown): string {
  if (typeof raw !== "string" || raw.length > 2_000) return "/admin";
  let url: URL;
  try {
    url = new URL(raw, "https://admin.invalid");
  } catch {
    return "/admin";
  }
  if (url.origin !== "https://admin.invalid" || !/^\/admin(\/|$)/.test(url.pathname)) return "/admin";
  const path = url.pathname.replace(/\/{2,}/g, "/").slice(0, 300);
  const kept = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (SAFE_QUERY_KEYS.has(key) && SAFE_VALUE.test(value) && !/@/.test(value)) kept.append(key, value);
  }
  const query = kept.toString();
  return query ? `${path}?${query}`.slice(0, 500) : path;
}

export function validateReportMessage(raw: unknown): string {
  const message = typeof raw === "string" ? raw.replace(/\r\n/g, "\n").trim() : "";
  if (!message) throw new ProblemReportError("Describe the problem in a few words.");
  if (message.length > MAX_REPORT_MESSAGE) throw new ProblemReportError(`Keep the message under ${MAX_REPORT_MESSAGE} characters.`);
  return message;
}
