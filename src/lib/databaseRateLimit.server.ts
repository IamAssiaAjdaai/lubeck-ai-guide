import "server-only";

import { createHmac } from "node:crypto";

import { and, asc, eq, gte, isNotNull, lt, sql } from "drizzle-orm";

import { getDb } from "@/db/client";
import { rateLimitEventsTable } from "@/db/rateLimitSchema";

export type DatabaseRateLimitResult = Readonly<{
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
  /** Refund: delete the leased slot. */
  release?: () => Promise<void>;
  /** Keep the slot and store the response for same-request replay. */
  complete?: (response: Record<string, unknown>) => Promise<void>;
  /**
   * Keep the slot without a replayable response (for example a non-refundable
   * provider failure). The request key is cleared so a retry with the same ID
   * starts a new request instead of waiting on a response that never comes.
   */
  consume?: () => Promise<void>;
  replay?: Record<string, unknown>;
  duplicate?: "pending" | "conflict";
}>;

export class DatabaseRateLimitUnavailableError extends Error {
  constructor() {
    super("RATE_LIMIT_UNAVAILABLE");
  }
}

const RETENTION_MS = 48 * 60 * 60 * 1_000;

export async function consumeDatabaseRateLimit(
  input: Readonly<{
    scope: string;
    identifier: string;
    maxRequests: number;
    windowMs: number;
    refundable?: boolean;
    request?: Readonly<{ id: string; digest: string }>;
  }>,
): Promise<DatabaseRateLimitResult> {
  if (
    !input.scope.trim() ||
    !input.identifier ||
    !Number.isSafeInteger(input.maxRequests) ||
    input.maxRequests <= 0 ||
    !Number.isSafeInteger(input.windowMs) ||
    input.windowMs <= 0
  ) {
    throw new Error("INVALID_RATE_LIMIT");
  }

  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  if (!secret) {
    throw new DatabaseRateLimitUnavailableError();
  }

  const identifierHash = createHmac("sha256", secret)
    .update(`${input.scope}\0${input.identifier}`)
    .digest("hex");
  const lockKey = `${input.scope}:${identifierHash}`;
  const now = new Date();
  const cutoff = new Date(now.getTime() - input.windowMs);
  const leaseUntil = input.refundable ? new Date(now.getTime() + 60_000) : undefined;
  const retentionCutoff = new Date(now.getTime() - RETENTION_MS);

  try {
    return await getDb().transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0::bigint))`,
      );

      await tx
        .delete(rateLimitEventsTable)
        .where(lt(rateLimitEventsTable.createdAt, retentionCutoff));

      const owner = and(eq(rateLimitEventsTable.scope, input.scope), eq(rateLimitEventsTable.identifierHash, identifierHash));
      if (input.refundable) {
        await tx.delete(rateLimitEventsTable).where(and(owner, lt(rateLimitEventsTable.leaseUntil, now)));
      }
      const requestKey = input.request ? createHmac("sha256", secret).update(input.request.id).digest("hex") : undefined;

      const active = await tx
        .select({ createdAt: rateLimitEventsTable.createdAt })
        .from(rateLimitEventsTable)
        .where(
          and(
            eq(rateLimitEventsTable.scope, input.scope),
            eq(rateLimitEventsTable.identifierHash, identifierHash),
            gte(rateLimitEventsTable.createdAt, cutoff),
          ),
        )
        .orderBy(asc(rateLimitEventsTable.createdAt))
        .limit(input.maxRequests);

      const oldest = active[0]?.createdAt ?? now;
      const reset = oldest.getTime() + input.windowMs;

      if (requestKey) {
        const [existing] = await tx.select({ digest: rateLimitEventsTable.requestDigest, response: rateLimitEventsTable.response })
          .from(rateLimitEventsTable).where(and(owner, eq(rateLimitEventsTable.requestKey, requestKey))).limit(1);
        if (existing) {
          const result = { success: false, limit: input.maxRequests, remaining: Math.max(0, input.maxRequests - active.length), reset };
          if (existing.digest !== input.request?.digest) return { ...result, duplicate: "conflict" as const };
          return existing.response ? { ...result, replay: existing.response } : { ...result, duplicate: "pending" as const };
        }
      }

      if (active.length >= input.maxRequests) {
        return {
          success: false,
          limit: input.maxRequests,
          remaining: 0,
          reset,
        };
      }

      const insert = tx.insert(rateLimitEventsTable).values({
        scope: input.scope,
        identifierHash,
        createdAt: now,
        ...(input.refundable ? { leaseUntil, requestKey, requestDigest: input.request?.digest } : {}),
      });
      const reservation = input.refundable
        ? (await insert.returning({ id: rateLimitEventsTable.id }))[0]
        : undefined;
      if (!input.refundable) await insert;
      if (input.refundable && !reservation) throw new DatabaseRateLimitUnavailableError();

      return {
        success: true,
        limit: input.maxRequests,
        remaining: Math.max(0, input.maxRequests - active.length - 1),
        reset,
        ...(reservation ? {
          release: async () => {
            await getDb().delete(rateLimitEventsTable).where(and(
              eq(rateLimitEventsTable.id, reservation.id), owner, isNotNull(rateLimitEventsTable.leaseUntil),
            ));
          },
          complete: async (response: Record<string, unknown>) => {
            const completed = await getDb().update(rateLimitEventsTable)
              .set({ leaseUntil: null, response: requestKey ? Object.fromEntries(Object.entries(response).filter(([key]) => key !== "allowance")) : null })
              .where(and(eq(rateLimitEventsTable.id, reservation.id), owner, isNotNull(rateLimitEventsTable.leaseUntil),
                gte(rateLimitEventsTable.leaseUntil, new Date())))
              .returning({ id: rateLimitEventsTable.id });
            if (completed.length !== 1) throw new DatabaseRateLimitUnavailableError();
          },
          consume: async () => {
            const consumed = await getDb().update(rateLimitEventsTable)
              .set({ leaseUntil: null, requestKey: null, requestDigest: null, response: null })
              .where(and(eq(rateLimitEventsTable.id, reservation.id), owner, isNotNull(rateLimitEventsTable.leaseUntil)))
              .returning({ id: rateLimitEventsTable.id });
            if (consumed.length !== 1) throw new DatabaseRateLimitUnavailableError();
          },
        } : {}),
      };
    });
  } catch (error) {
    if (error instanceof DatabaseRateLimitUnavailableError) throw error;
    throw new DatabaseRateLimitUnavailableError();
  }
}
