import { createHmac, randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { user } from "@/db/authSchema";
import { closeDb, getDb } from "@/db/client";
import {
  commerceEntitlements,
  commerceProductGrants,
  commerceProducts,
  commerceProviderEvents,
  commerceSubscriptions,
} from "@/db/commerceSchema";
import {
  handleRevenueCatWebhookRequest,
  processRevenueCatWebhookEvent,
  type RevenueCatWebhookEnvelope,
} from "@/lib/commerce/revenueCatWebhook.server";

const runIntegration = process.env.COMMERCE_DB_INTEGRATION === "1";
const DAY = 24 * 60 * 60 * 1000;

describe.skipIf(!runIntegration)("RevenueCat PostgreSQL reconciliation", () => {
  const suffix = randomUUID().slice(0, 8);
  const userId = `revenuecat-user-${suffix}`;
  const deletedUserId = `revenuecat-deleted-${suffix}`;
  let productId = 0;

  function envelope(input: {
    id: string;
    type: string;
    eventAt: number;
    userId?: string;
    productId?: string;
    originalTransactionId?: string;
    expirationAt?: number;
    cancelReason?: string;
  }): RevenueCatWebhookEnvelope {
    return {
      api_version: "1.0",
      event: {
        id: `${suffix}-${input.id}`,
        type: input.type,
        event_timestamp_ms: input.eventAt,
        app_user_id: input.userId ?? userId,
        product_id: input.productId ?? "com.citywalk.premium.monthly",
        transaction_id: `${suffix}-${input.id}-transaction`,
        original_transaction_id: input.originalTransactionId ?? `${suffix}-original`,
        expiration_at_ms: input.expirationAt ?? input.eventAt + 30 * DAY,
        purchased_at_ms: input.eventAt,
        store: "APP_STORE",
        environment: "SANDBOX",
        cancel_reason: input.cancelReason,
      },
    };
  }

  beforeAll(async () => {
    const db = getDb();
    await db.insert(user).values([
      {
        id: userId,
        name: "RevenueCat integration user",
        email: `${userId}@example.invalid`,
        emailVerified: true,
      },
      {
        id: deletedUserId,
        name: "RevenueCat deleted integration user",
        email: `${deletedUserId}@example.invalid`,
        emailVerified: true,
      },
    ]);
    const [product] = await db
      .insert(commerceProducts)
      .values({
        slug: "citywalk-premium",
        name: "CITYWALK Premium",
        kind: "feature_bundle",
        active: false,
      })
      .onConflictDoUpdate({
        target: commerceProducts.slug,
        set: { updatedAt: new Date() },
      })
      .returning({ id: commerceProducts.id });
    productId = product!.id;
    await db
      .insert(commerceProductGrants)
      .values({
        productId,
        scopeType: "feature",
        scopeKey: "premium",
        durationDays: null,
      })
      .onConflictDoNothing();
  });

  afterAll(async () => {
    const db = getDb();
    const providerPrefix = `${suffix}-`;
    await db.delete(commerceEntitlements).where(eq(commerceEntitlements.productId, productId));
    await db.delete(commerceSubscriptions).where(eq(commerceSubscriptions.productId, productId));
    const events = await db
      .select({ id: commerceProviderEvents.id, providerEventId: commerceProviderEvents.providerEventId })
      .from(commerceProviderEvents)
      .where(eq(commerceProviderEvents.provider, "revenuecat"));
    for (const event of events) {
      if (event.providerEventId.startsWith(providerPrefix)) {
        await db.delete(commerceProviderEvents).where(eq(commerceProviderEvents.id, event.id));
      }
    }
    await db.delete(commerceProductGrants).where(eq(commerceProductGrants.productId, productId));
    await db.delete(user).where(eq(user.id, userId));
    await db.delete(user).where(eq(user.id, deletedUserId));
    await closeDb();
  });

  it("grants Premium from a verified initial purchase and deduplicates redelivery", async () => {
    const eventAt = Date.parse("2030-01-01T00:00:00Z");
    const initial = envelope({ id: "initial", type: "INITIAL_PURCHASE", eventAt });
    await expect(processRevenueCatWebhookEvent(initial)).resolves.toBe("processed");
    await expect(processRevenueCatWebhookEvent(initial)).resolves.toBe("duplicate");

    const [subscription] = await getDb()
      .select()
      .from(commerceSubscriptions)
      .where(
        and(
          eq(commerceSubscriptions.provider, "revenuecat"),
          eq(commerceSubscriptions.providerSubscriptionId, `${suffix}-original`),
        ),
      );
    expect(subscription).toMatchObject({
      userId,
      productId,
      providerProductId: "com.citywalk.premium.monthly",
      status: "active",
      willRenew: true,
    });
    expect(subscription?.providerEventAt?.getTime()).toBe(eventAt);

    const [entitlement] = await getDb()
      .select()
      .from(commerceEntitlements)
      .where(eq(commerceEntitlements.sourceSubscriptionId, subscription!.id));
    expect(entitlement).toMatchObject({
      userId,
      scopeType: "feature",
      scopeKey: "premium",
      status: "active",
    });
  });

  it("keeps access through voluntary cancellation and ignores an older renewal", async () => {
    const cancellationAt = Date.parse("2030-01-10T00:00:00Z");
    await expect(processRevenueCatWebhookEvent(envelope({
      id: "cancel",
      type: "CANCELLATION",
      eventAt: cancellationAt,
      cancelReason: "UNSUBSCRIBE",
      expirationAt: Date.parse("2030-02-01T00:00:00Z"),
    }))).resolves.toBe("processed");

    const [canceled] = await getDb()
      .select()
      .from(commerceSubscriptions)
      .where(eq(commerceSubscriptions.providerSubscriptionId, `${suffix}-original`));
    expect(canceled).toMatchObject({ status: "canceled", willRenew: false });

    const [entitlement] = await getDb()
      .select()
      .from(commerceEntitlements)
      .where(eq(commerceEntitlements.sourceSubscriptionId, canceled!.id));
    expect(entitlement?.status).toBe("active");

    await expect(processRevenueCatWebhookEvent(envelope({
      id: "stale-renewal",
      type: "RENEWAL",
      eventAt: cancellationAt - DAY,
    }))).resolves.toBe("ignored");
    const [afterStale] = await getDb()
      .select({ status: commerceSubscriptions.status, providerEventAt: commerceSubscriptions.providerEventAt })
      .from(commerceSubscriptions)
      .where(eq(commerceSubscriptions.id, canceled!.id));
    expect(afterStale?.status).toBe("canceled");
    expect(afterStale?.providerEventAt?.getTime()).toBe(cancellationAt);
  });

  it("reactivates on a newer renewal and removes access on expiration", async () => {
    const renewalAt = Date.parse("2030-01-20T00:00:00Z");
    await expect(processRevenueCatWebhookEvent(envelope({
      id: "renewal",
      type: "RENEWAL",
      eventAt: renewalAt,
      expirationAt: Date.parse("2030-02-20T00:00:00Z"),
    }))).resolves.toBe("processed");

    const [subscription] = await getDb()
      .select()
      .from(commerceSubscriptions)
      .where(eq(commerceSubscriptions.providerSubscriptionId, `${suffix}-original`));
    expect(subscription).toMatchObject({ status: "active", willRenew: true });

    const expirationAt = Date.parse("2030-02-20T00:00:01Z");
    await expect(processRevenueCatWebhookEvent(envelope({
      id: "expiration",
      type: "EXPIRATION",
      eventAt: expirationAt,
      expirationAt,
    }))).resolves.toBe("processed");

    const [expiredSubscription] = await getDb()
      .select()
      .from(commerceSubscriptions)
      .where(eq(commerceSubscriptions.id, subscription!.id));
    const [expiredEntitlement] = await getDb()
      .select()
      .from(commerceEntitlements)
      .where(eq(commerceEntitlements.sourceSubscriptionId, subscription!.id));
    expect(expiredSubscription?.status).toBe("expired");
    expect(expiredEntitlement?.status).toBe("expired");
  });

  it("revokes immediately for a customer-support refund", async () => {
    const originalTransactionId = `${suffix}-refund-original`;
    const initialAt = Date.parse("2031-01-01T00:00:00Z");
    await processRevenueCatWebhookEvent(envelope({
      id: "refund-initial",
      type: "INITIAL_PURCHASE",
      eventAt: initialAt,
      originalTransactionId,
    }));
    await expect(processRevenueCatWebhookEvent(envelope({
      id: "refund",
      type: "CANCELLATION",
      eventAt: initialAt + DAY,
      originalTransactionId,
      cancelReason: "CUSTOMER_SUPPORT",
    }))).resolves.toBe("processed");

    const [subscription] = await getDb()
      .select()
      .from(commerceSubscriptions)
      .where(eq(commerceSubscriptions.providerSubscriptionId, originalTransactionId));
    const [entitlement] = await getDb()
      .select()
      .from(commerceEntitlements)
      .where(eq(commerceEntitlements.sourceSubscriptionId, subscription!.id));
    expect(subscription?.status).toBe("revoked");
    expect(entitlement?.status).toBe("revoked");
    expect(entitlement?.revocationReason).toContain("CUSTOMER_SUPPORT");
  });

  it("records billing issues without creating or reviving paid access", async () => {
    const eventAt = Date.parse("2031-01-01T00:00:00Z");
    const originalTransactionId = suffix + "-failed-payment";
    const paymentIssue = (id: string, time: number) => envelope({
      id, type: "BILLING_ISSUE", eventAt: time, originalTransactionId,
    });
    await expect(processRevenueCatWebhookEvent(paymentIssue("no-purchase", eventAt))).resolves.toBe("ignored");

    await expect(processRevenueCatWebhookEvent(envelope({
      id: "paid-before-issue", type: "INITIAL_PURCHASE", eventAt, originalTransactionId,
    }))).resolves.toBe("processed");
    await expect(processRevenueCatWebhookEvent(paymentIssue("issue-while-paid", eventAt + DAY))).resolves.toBe("processed");
    const [subscription] = await getDb().select().from(commerceSubscriptions)
      .where(eq(commerceSubscriptions.providerSubscriptionId, originalTransactionId));
    expect(subscription?.status).toBe("billing_issue");
    const access = async () => {
      const [entitlement] = await getDb().select().from(commerceEntitlements)
        .where(eq(commerceEntitlements.sourceSubscriptionId, subscription!.id));
      return entitlement;
    };
    expect(await access()).toMatchObject({ status: "active", expiresAt: new Date(eventAt + 30 * DAY) });

    await expect(processRevenueCatWebhookEvent(envelope({
      id: "paid-then-refunded", type: "CANCELLATION", eventAt: eventAt + 2 * DAY,
      originalTransactionId, cancelReason: "CUSTOMER_SUPPORT",
    }))).resolves.toBe("processed");
    await expect(processRevenueCatWebhookEvent(paymentIssue("issue-after-refund", eventAt + 3 * DAY)))
      .resolves.toBe("ignored");
    expect(await access()).toMatchObject({ status: "revoked" });
  });

  it("limits the repeatable City Pass to 72 hours and ignores renewal or redelivery", async () => {
    const db = getDb();
    const [pass] = await db.insert(commerceProducts).values({
      slug: "lubeck-digital-guide-pass-72h", kind: "city_pass", name: "Synthetic Lübeck City Pass", active: false,
    }).returning({ id: commerceProducts.id });
    await db.insert(commerceProductGrants).values({
      productId: pass.id, scopeType: "city", scopeKey: "lubeck", durationDays: 3,
    });
    try {
      const purchasedAt = Date.parse("2032-01-01T10:00:00Z");
      const purchase = envelope({
        id: "pass-purchase", type: "NON_RENEWING_PURCHASE", eventAt: purchasedAt,
        productId: "com.citywalk.lubeck.pass72h.v2", originalTransactionId: suffix + "-pass",
        expirationAt: purchasedAt + 30 * DAY,
      });
      await expect(processRevenueCatWebhookEvent(purchase)).resolves.toBe("processed");
      await expect(processRevenueCatWebhookEvent(purchase)).resolves.toBe("duplicate");
      await expect(processRevenueCatWebhookEvent({ ...purchase, event: {
        ...purchase.event, id: suffix + "-pass-renewal", type: "RENEWAL",
        event_timestamp_ms: purchasedAt + DAY,
      } })).resolves.toBe("ignored");
      await expect(processRevenueCatWebhookEvent({ ...purchase, event: {
        ...purchase.event, id: suffix + "-pass-refund", type: "CANCELLATION",
        cancel_reason: "CUSTOMER_SUPPORT", event_timestamp_ms: purchasedAt + DAY,
      } })).resolves.toBe("processed");
      await expect(processRevenueCatWebhookEvent({ ...purchase, event: {
        ...purchase.event, id: suffix + "-pass-refund-reversed", type: "REFUND_REVERSED",
        event_timestamp_ms: purchasedAt + 2 * DAY,
      } })).resolves.toBe("processed");
      const [subscription] = await db.select().from(commerceSubscriptions)
        .where(eq(commerceSubscriptions.productId, pass.id));
      expect(subscription).toMatchObject({ willRenew: false, currentPeriodEndsAt: new Date(purchasedAt + 3 * DAY) });
      const [entitlement] = await db.select().from(commerceEntitlements)
        .where(eq(commerceEntitlements.productId, pass.id));
      expect(entitlement).toMatchObject({
        userId, scopeType: "city", scopeKey: "lubeck", status: "active", expiresAt: new Date(purchasedAt + 3 * DAY),
      });

      const onGoogle = (id: string, type: string, eventAt: number, period?: string) => {
        const { api_version, event } = envelope({
          id, type, eventAt, productId: "com.citywalk.lubeck.pass72h.v2:prepaid-3d",
          originalTransactionId: suffix + "-google", expirationAt: eventAt + 30 * DAY,
        });
        return processRevenueCatWebhookEvent({ api_version, event: { ...event, store: "PLAY_STORE", period_type: period } });
      };
      const again = purchasedAt + 10 * DAY;
      await expect(onGoogle("google-normal", "INITIAL_PURCHASE", purchasedAt, "NORMAL")).resolves.toBe("ignored");
      await expect(onGoogle("google-first", "INITIAL_PURCHASE", purchasedAt, "PREPAID")).resolves.toBe("processed");
      await expect(onGoogle("google-expired", "EXPIRATION", purchasedAt + 3 * DAY, "PREPAID")).resolves.toBe("processed");
      await expect(onGoogle("google-again", "RENEWAL", again, "PREPAID")).resolves.toBe("processed");
      const google = await db.select().from(commerceEntitlements)
        .where(eq(commerceEntitlements.sourceSubscriptionId, `rc:play_store:${suffix}-google`));
      expect(google).toHaveLength(1);
      expect(google[0]).toMatchObject({ status: "active", expiresAt: new Date(again + 3 * DAY) });
      const [googleSubscription] = await db.select().from(commerceSubscriptions)
        .where(eq(commerceSubscriptions.id, `rc:play_store:${suffix}-google`));
      expect(googleSubscription).toMatchObject({ willRenew: false, providerProductId: "com.citywalk.lubeck.pass72h.v2" });
    } finally {
      await db.delete(commerceEntitlements).where(eq(commerceEntitlements.productId, pass.id));
      await db.delete(commerceSubscriptions).where(eq(commerceSubscriptions.productId, pass.id));
      await db.delete(commerceProductGrants).where(eq(commerceProductGrants.productId, pass.id));
      await db.delete(commerceProducts).where(eq(commerceProducts.id, pass.id));
    }
  });

  it("accepts a sandbox purchase on production only for a listed test account", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COMMERCE_REVENUECAT_WEBHOOK_AUTHORIZATION", "test-authorization");
    vi.stubEnv("COMMERCE_REVENUECAT_WEBHOOK_SIGNING_SECRET", "test-signing");
    const deliver = (id: string, app_user_id: string) => {
      const { api_version, event } = envelope({
        id, type: "INITIAL_PURCHASE", eventAt: Date.parse("2033-01-01T00:00:00Z"),
        originalTransactionId: `${suffix}-${id}`,
      });
      const rawBody = JSON.stringify({ api_version, event: { ...event, app_user_id } });
      const t = Math.floor(Date.now() / 1000);
      const v1 = createHmac("sha256", "test-signing").update(`${t}.${rawBody}`).digest("hex");
      return handleRevenueCatWebhookRequest({ rawBody, headers: new Headers({
        authorization: "test-authorization", "x-revenuecat-webhook-signature": `t=${t},v1=${v1}`,
      }) });
    };
    try {
      vi.stubEnv("COMMERCE_REVENUECAT_SANDBOX_USER_IDS", "");
      await expect(deliver("sandbox-unset", userId)).resolves.toBe("ignored");
      vi.stubEnv("COMMERCE_REVENUECAT_SANDBOX_USER_IDS", `someone-else, ${userId}`);
      await expect(deliver("sandbox-unlisted", deletedUserId)).resolves.toBe("ignored");
      await expect(deliver("sandbox-part", userId.slice(0, -1))).resolves.toBe("ignored");
      await expect(deliver("sandbox-listed", userId)).resolves.toBe("processed");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("fails closed for unknown products and unknown users", async () => {
    const eventAt = Date.parse("2032-01-01T00:00:00Z");
    await expect(processRevenueCatWebhookEvent(envelope({
      id: "unknown-product",
      type: "INITIAL_PURCHASE",
      eventAt,
      productId: "com.citywalk.unknown",
      originalTransactionId: `${suffix}-unknown-product-original`,
    }))).resolves.toBe("ignored");
    await expect(processRevenueCatWebhookEvent(envelope({
      id: "unknown-user",
      type: "INITIAL_PURCHASE",
      eventAt: eventAt + 1,
      userId: `${suffix}-missing-user`,
      originalTransactionId: `${suffix}-unknown-user-original`,
    }))).resolves.toBe("ignored");
  });

  it("does not reattach a deleted account from a later webhook", async () => {
    const originalTransactionId = `${suffix}-deleted-original`;
    const eventAt = Date.parse("2033-01-01T00:00:00Z");
    await processRevenueCatWebhookEvent(envelope({
      id: "deleted-initial",
      type: "INITIAL_PURCHASE",
      eventAt,
      userId: deletedUserId,
      originalTransactionId,
    }));
    await getDb().delete(user).where(eq(user.id, deletedUserId));

    await expect(processRevenueCatWebhookEvent(envelope({
      id: "deleted-renewal",
      type: "RENEWAL",
      eventAt: eventAt + DAY,
      userId: deletedUserId,
      originalTransactionId,
    }))).resolves.toBe("ignored");

    const [subscription] = await getDb()
      .select({ userId: commerceSubscriptions.userId })
      .from(commerceSubscriptions)
      .where(eq(commerceSubscriptions.providerSubscriptionId, originalTransactionId));
    expect(subscription?.userId).toBeNull();
  });
});
