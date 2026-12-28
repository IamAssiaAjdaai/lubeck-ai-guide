// Sign-in abuse limits. Better Auth's default counter lives in memory, which a
// Cloudflare Worker does not share between isolates, so these count in PostgreSQL.
// Plain-Node scripts build auth too: keep server-only imports inside functions.

const FIFTEEN_MINUTES_SECONDS = 15 * 60;

// The endpoints that take a password or send an email. Session reads stay unmetered.
const LIMITED_PATHS = /^\/(sign-in|sign-up|change-password|change-email|request-password-reset|send-verification-email)(\/|$)/;

// Per account, whatever address the calls come from.
const EMAIL_LIMITS: Readonly<Record<string, number>> = {
  "/sign-in/email": 20,
  "/send-verification-email": 3,
};

async function consume(scope: string, identifier: string, maxRequests: number, windowSeconds: number) {
  const { consumeDatabaseRateLimit } = await import("@/lib/databaseRateLimit.server");
  return consumeDatabaseRateLimit({ scope, identifier, maxRequests, windowMs: windowSeconds * 1_000 });
}

/** Better Auth's per-address limiter. Its key is "<address>|<path>". */
export const authRateLimitStorage = {
  async consume(key: string, rule: Readonly<{ window: number; max: number }>) {
    if (!LIMITED_PATHS.test(key.slice(key.lastIndexOf("|") + 1))) return { allowed: true, retryAfter: null };
    const result = await consume("citywalk-auth-network", key, rule.max, rule.window);
    return result.success
      ? { allowed: true, retryAfter: null }
      : { allowed: false, retryAfter: Math.max(1, Math.ceil((result.reset - Date.now()) / 1_000)) };
  },
};

/** False when this account has used up its attempts for `path`. */
export async function allowAuthEmailAttempt(path: string, email: unknown): Promise<boolean> {
  const max = EMAIL_LIMITS[path];
  // A missing or oversized address is rejected by the endpoint itself.
  if (!max || typeof email !== "string" || !email || email.length > 320) return true;
  return (await consume(`citywalk-auth-email${path}`, email.trim().toLowerCase(), max, FIFTEEN_MINUTES_SECONDS)).success;
}

/** The address header the hosting platform sets itself; callers cannot choose it. */
export function authIpAddressHeaders(): string[] | undefined {
  if (process.env.CITYWALK_DATABASE_RUNTIME === "hyperdrive") return ["cf-connecting-ip"];
  return process.env.VERCEL ? ["x-real-ip"] : undefined;
}
