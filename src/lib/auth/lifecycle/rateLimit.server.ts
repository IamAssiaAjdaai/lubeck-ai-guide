import "server-only";

import { consumeDatabaseRateLimit } from "@/lib/databaseRateLimit.server";
import { clientNetwork } from "./clientNetwork";

export class LifecycleError extends Error {
  constructor(
    readonly code:
      | "UNAVAILABLE"
      | "RATE_LIMITED"
      | "REAUTH_REQUIRED"
      | "RETENTION_REVIEW_REQUIRED"
      | "INVALID_REQUEST",
    readonly status = 503,
  ) {
    super(code);
  }
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1_000;

// Shared PostgreSQL limiter. The database layer HMACs identifiers with
// BETTER_AUTH_SECRET before persistence, so email addresses, user IDs and
// reset tokens are never stored in the rate-limit table.
// "delete" is the signed-in deletion; "delete-confirm" is the anonymous emailed
// link. Separate windows, so anonymous traffic cannot block signed-in users.
export async function limitLifecycle(
  action: "request" | "reset" | "validate" | "delete" | "delete-confirm",
  identity: string,
  headers: Headers,
) {
  if (!process.env.BETTER_AUTH_SECRET?.trim()) {
    throw new LifecycleError("UNAVAILABLE");
  }

  const consume = async (scope: string, identifier: string, maxRequests: number) => {
    const result = await consumeDatabaseRateLimit({ scope, identifier, maxRequests, windowMs: FIFTEEN_MINUTES_MS });
    if (!result.success) throw new LifecycleError("RATE_LIMITED", 429);
  };

  try {
    // Narrowest first: a rejected call must not use up the shared ceiling.
    const network = clientNetwork(headers);
    if (network) await consume(`citywalk-account-${action}-ip`, network, 10);
    await consume(`citywalk-account-${action}`, identity, action === "request" ? 3 : 10);
    await consume(`citywalk-account-${action}-global`, "all", 60);
  } catch (error) {
    if (error instanceof LifecycleError) throw error;
    throw new LifecycleError("UNAVAILABLE");
  }
}
