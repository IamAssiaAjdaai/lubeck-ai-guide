import "server-only";
import { and, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { commerceEntitlements as grants, commerceOrders as orders, commerceSubscriptions as subscriptions } from "@/db/commerceSchema";

/** Uses the verified backend ledger, never client CustomerInfo, receipts or native headers. */
export async function hasVerifiedGuideEntitlement(userId: string, citySlug: string, now = new Date()) {
  const [row] = await getDb().select({ id: grants.id }).from(grants)
    .leftJoin(subscriptions, eq(grants.sourceSubscriptionId, subscriptions.id))
    .leftJoin(orders, eq(grants.sourceOrderId, orders.id))
    .where(and(
      eq(grants.userId, userId), eq(grants.status, "active"), isNull(grants.revokedAt),
      or(isNull(grants.expiresAt), gt(grants.expiresAt, now)),
      or(and(eq(grants.scopeType, "feature"), eq(grants.scopeKey, "premium")),
        and(eq(grants.scopeType, "city"), eq(grants.scopeKey, citySlug))),
      or(
        and(eq(subscriptions.userId, userId), eq(subscriptions.productId, grants.productId),
          eq(subscriptions.provider, "revenuecat"), eq(subscriptions.environment, "production"),
          inArray(subscriptions.store, ["app_store", "play_store"]),
          inArray(subscriptions.status, ["active", "canceled", "grace_period", "billing_issue"]),
          gt(subscriptions.currentPeriodEndsAt, now)),
        // Existing paid Stripe rights survive checkout closure. Direct Store sandbox
        // orders and unknown providers cannot confer production Guide authority.
        and(eq(orders.userId, userId), eq(orders.productId, grants.productId),
          eq(orders.provider, "stripe"), inArray(orders.status, ["paid", "partially_refunded"]))
      ),
    )).limit(1);
  return Boolean(row);
}
