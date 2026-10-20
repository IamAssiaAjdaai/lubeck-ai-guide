// @vitest-environment node
import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/lifecycle/email.server", () => ({ sendEmailVerificationEmail: vi.fn() }));
const provider = vi.hoisted(() => ({ create: vi.fn(), options: vi.fn() }));
vi.mock("groq-sdk", () => ({ default: class { constructor(options: unknown) { provider.options(options); } chat = { completions: { create: provider.create } }; } }));
import { getDb, closeDb } from "@/db/client";
import { user, session } from "@/db/authSchema";
import { commerceProducts, commerceProductGrants, commerceEntitlements, commerceSubscriptions, commerceOrders, commercePrices } from "@/db/commerceSchema";
import { rateLimitEventsTable } from "@/db/rateLimitSchema";
import { createCitywalkAuth } from "@/lib/auth/factory.server";
import { processRevenueCatWebhookEvent } from "@/lib/commerce/revenueCatWebhook.server";
import { authorizeGuide, reserveGuideBudget } from "@/lib/guideAccess.server";
import { aiGuideRateLimit } from "@/lib/rateLimit";
import { POST } from "@/app/api/guide/route";
import { GET } from "@/app/api/guide/eligibility/route";

const origin = "http://127.0.0.1:3191";
const body = { citySlug: "lubeck", placeSlug: "holstentor", locale: "en" as const, question: "What is this place?" };
let owner: { id: string; cookie: string }, other: { id: string; cookie: string };
const request = (cookie = owner.cookie, extra: Record<string, string> = {}) => new Request(origin + "/api/guide", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json", ...extra }, body: JSON.stringify(body) });
const eligible = async (cookie = owner.cookie) => (await GET(new Request(origin + "/api/guide/eligibility?citySlug=lubeck&placeSlug=holstentor", { headers: { Cookie: cookie } }))).json();
const answer = { choices: [{ message: { content: JSON.stringify({ answer: "Insufficient verified evidence.", groundingStatus: "insufficient_evidence", usedChunkIds: [] }) } }] };

describe.runIf(process.env.GUIDE_DB_INTEGRATION === "1")("paid Guide with real synthetic sessions and PostgreSQL grants", () => {
  beforeAll(async () => {
    const target = new URL(process.env.DATABASE_URL!);
    if (target.hostname !== "127.0.0.1" || !/^\/cw_guide_\d+$/.test(target.pathname)) throw new Error("Fresh loopback Guide DB required");
    vi.stubEnv("BETTER_AUTH_SECRET", "synthetic-guide-auth-secret-at-least-32-characters");
    vi.stubEnv("BETTER_AUTH_URL", origin); vi.stubEnv("CITYWALK_CONTENT_SOURCE", "code");
    const auth = createCitywalkAuth({ allowEmailSignUp: true });
    async function traveler() {
      const email = `${randomUUID()}@example.invalid`, password = "synthetic-guide-password";
      const created = await auth.api.signUpEmail({ body: { email, password, name: "Synthetic" } });
      await getDb().update(user).set({ emailVerified: true }).where(eq(user.id, created.user.id));
      const signed = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
      return { id: created.user.id, cookie: signed.headers.get("set-cookie")!.split(";")[0] };
    }
    owner = await traveler(); other = await traveler();
    const [product] = await getDb().insert(commerceProducts).values({ slug: "citywalk-premium", name: "Synthetic Premium", kind: "feature_bundle", active: false }).returning();
    await getDb().insert(commerceProductGrants).values({ productId: product.id, scopeType: "feature", scopeKey: "premium", durationDays: null });
    for (const account of [owner, other]) {
      await processRevenueCatWebhookEvent({ api_version: "1.0", event: { id: randomUUID(), type: "INITIAL_PURCHASE", app_user_id: account.id, product_id: "com.citywalk.premium.monthly", transaction_id: randomUUID(), original_transaction_id: randomUUID(), store: "APP_STORE", environment: "PRODUCTION", event_timestamp_ms: Date.now(), purchased_at_ms: Date.now(), expiration_at_ms: Date.now() + 86_400_000 } });
    }
  });
  beforeEach(async () => {
    vi.stubEnv("CITYWALK_PAID_GUIDE_ENABLED", "true"); vi.stubEnv("CITYWALK_GUIDE_PROVIDER_APPROVED", "true"); vi.stubEnv("CITYWALK_PAID_GUIDE_DAILY_REQUEST_BUDGET", "100"); vi.stubEnv("GROQ_API_KEY", "synthetic-never-sent");
    await getDb().delete(rateLimitEventsTable);
    await getDb().update(commerceEntitlements).set({ status: "active", revokedAt: null, expiresAt: new Date(Date.now() + 86_400_000) });
    await getDb().update(commerceSubscriptions).set({ status: "active", environment: "production", currentPeriodEndsAt: new Date(Date.now() + 86_400_000) });
    provider.create.mockReset().mockResolvedValue(answer); provider.options.mockClear();
  });
  afterAll(async () => { await closeDb(); vi.unstubAllEnvs(); });
  it("supports the exact native client cookie contract, eligibility and POST with a verified Premium grant", async () => {
    const nativeModule = "../../mobile/src/lib/api/client";
    const { createCitywalkApiClient } = await import(nativeModule);
    const client = createCitywalkApiClient({ origin, getAuthCookie: async () => owner.cookie, getVisitorId: async () => randomUUID(), fetchImpl: (async (url: RequestInfo | URL, init?: RequestInit) => { const req = new Request(String(url), init); return req.method === "POST" ? POST(req) : GET(req); }) as typeof fetch });
    expect(await client.getGuideEligibility("lubeck", "holstentor")).toEqual({ eligible: true });
    expect(provider.create).not.toHaveBeenCalled();
    expect(await client.askGuide(body)).toMatchObject({ answer: "Insufficient verified evidence.", allowance: { tier: "premium", limit: 20, remaining: 19 } });
    expect(provider.options).toHaveBeenCalledWith(expect.objectContaining({ maxRetries: 0, timeout: 15_000 }));
    expect(provider.create.mock.calls[0][0].max_completion_tokens).toBe(1024);
  });
  it.each(["", "better-auth.session_token=forged"])("rejects missing or forged session despite native/paid claims: %s", async cookie => {
    expect(await eligible(cookie)).toEqual({ eligible: false });
    const result = await POST(request(cookie, { Origin: "citywalk://", "X-Native-Client": "true", "X-Premium": "true", "X-Citywalk-Account": owner.id }));
    expect(result.status).toBe(401); expect(provider.create).not.toHaveBeenCalled();
  });
  it("rejects wrong-account assertions even if both accounts are paid", async () => {
    expect((await POST(request(other.cookie, { "X-Citywalk-Account": owner.id }))).status).toBe(403);
    expect(provider.create).not.toHaveBeenCalled();
  });
  it.each(["revoked", "expired", "other-account", "sandbox", "subscription-expired"])("fails both routes closed for %s", async state => {
    if (state === "revoked") await getDb().update(commerceEntitlements).set({ status: "revoked" }).where(eq(commerceEntitlements.userId, owner.id));
    if (state === "expired") await getDb().update(commerceEntitlements).set({ expiresAt: new Date(0) }).where(eq(commerceEntitlements.userId, owner.id));
    if (state === "other-account") await getDb().update(commerceSubscriptions).set({ userId: other.id }).where(eq(commerceSubscriptions.userId, owner.id));
    if (state === "sandbox") await getDb().update(commerceSubscriptions).set({ environment: "sandbox" });
    if (state === "subscription-expired") await getDb().update(commerceSubscriptions).set({ currentPeriodEndsAt: new Date(0) });
    expect(await eligible()).toEqual({ eligible: false }); expect((await POST(request())).status).toBe(403); expect(provider.create).not.toHaveBeenCalled();
    if (state === "other-account") await getDb().update(commerceSubscriptions).set({ userId: owner.id }).where(eq(commerceSubscriptions.id, (await getDb().select().from(commerceEntitlements).where(eq(commerceEntitlements.userId, owner.id)))[0].sourceSubscriptionId!));
  });
  it("does not authorize a free account by naming a paid account", async () => {
    await getDb().update(commerceEntitlements).set({ status: "revoked" }).where(eq(commerceEntitlements.userId, other.id));
    expect((await POST(request(other.cookie))).status).toBe(403); expect(provider.create).not.toHaveBeenCalled();
  });
  it("retains paid cancellation access until the verified period ends", async () => {
    await getDb().update(commerceSubscriptions).set({ status: "canceled", willRenew: false });
    expect(await eligible()).toEqual({ eligible: true }); expect((await POST(request())).status).toBe(200);
  });
  it("enforces the shared account burst limit independently of forged IP or visitor IDs", async () => {
    for (let i = 0; i < 10; i++) await aiGuideRateLimit.limit(owner.id);
    expect(await eligible()).toEqual({ eligible: false }); expect((await POST(request(owner.cookie, { "x-forwarded-for": "different" }))).status).toBe(429); expect(provider.create).not.toHaveBeenCalled();
  });
  it("enforces 20 requests per account across cities and does not consume on eligibility", async () => {
    await eligible(); await eligible(); expect(await getDb().select().from(rateLimitEventsTable)).toHaveLength(0);
    for (let i = 0; i < 20; i++) expect((await reserveGuideBudget({ userId: owner.id, budget: 100 })).success).toBe(true);
    expect(await eligible()).toEqual({ eligible: false });
    await expect(authorizeGuide(request(), "another-city")).rejects.toMatchObject({ status: 429 });
    expect((await POST(request())).status).toBe(429);
  });
  it("atomically caps deployment provider requests across users", async () => {
    vi.stubEnv("CITYWALK_PAID_GUIDE_DAILY_REQUEST_BUDGET", "1");
    const results = await Promise.all([POST(request()), POST(request(other.cookie))]);
    expect(results.map(r => r.status).sort()).toEqual([200, 429]); expect(provider.create).toHaveBeenCalledTimes(1);
    expect(await eligible()).toEqual({ eligible: false });
  });
  it("bounds attribution retries and charges provider failures without revealing their message", async () => {
    provider.create.mockResolvedValue({ choices: [{ message: { content: "invalid" } }] });
    expect((await POST(request())).status).toBe(200); expect(provider.create).toHaveBeenCalledTimes(2);
    provider.create.mockRejectedValue(Object.assign(new Error("synthetic-secret-provider-body"), { status: 429 }));
    const response = await POST(request()); expect(response.status).toBe(429); expect(await response.text()).not.toContain("synthetic-secret-provider-body");
    const scope = "citywalk-paid-guide-account-daily";
    const key = createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(`${scope}\0${owner.id}`).digest("hex");
    expect((await getDb().select().from(rateLimitEventsTable)).filter(r => r.scope === scope && r.identifierHash === key)).toHaveLength(2);
  });
  it("preserves a verified historical city-pass right while rejecting refunded orders", async () => {
    const db = getDb();
    const [grant] = await db.select().from(commerceEntitlements).where(eq(commerceEntitlements.userId, owner.id));
    const [price] = await db.insert(commercePrices).values({ productId: grant.productId, provider: "stripe", providerPriceId: randomUUID(), currency: "eur", unitAmount: 699 }).returning();
    const id = randomUUID();
    await db.insert(commerceOrders).values({ id, userId: owner.id, productId: grant.productId, priceId: price.id, provider: "stripe", status: "paid", currency: "eur", amountTotal: 699 });
    try {
      await db.update(commerceEntitlements).set({ sourceSubscriptionId: null, sourceOrderId: id, scopeType: "city", scopeKey: "lubeck" }).where(eq(commerceEntitlements.id, grant.id));
      expect(await eligible()).toEqual({ eligible: true }); expect((await POST(request())).status).toBe(200);
      await db.update(commerceOrders).set({ status: "refunded" }).where(eq(commerceOrders.id, id));
      expect(await eligible()).toEqual({ eligible: false }); expect((await POST(request())).status).toBe(403);
    } finally { await db.update(commerceEntitlements).set({ sourceSubscriptionId: grant.sourceSubscriptionId, sourceOrderId: null, scopeType: grant.scopeType, scopeKey: grant.scopeKey }).where(eq(commerceEntitlements.id, grant.id)); }
  });
  it("requires published place knowledge in both routes", async () => {
    const url = origin + "/api/guide/eligibility?citySlug=lubeck&placeSlug=not-published";
    expect(await (await GET(new Request(url, { headers: { Cookie: owner.cookie } }))).json()).toEqual({ eligible: false });
    const req = new Request(origin + "/api/guide", { method: "POST", headers: { Cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify({ ...body, placeSlug: "not-published" }) });
    expect((await POST(req)).status).toBe(404); expect(provider.create).not.toHaveBeenCalled();
  });
  it("rejects expired real sessions", async () => {
    await getDb().update(session).set({ expiresAt: new Date(0) }).where(eq(session.userId, other.id));
    expect(await eligible(other.cookie)).toEqual({ eligible: false }); expect((await POST(request(other.cookie))).status).toBe(401);
  });
});
