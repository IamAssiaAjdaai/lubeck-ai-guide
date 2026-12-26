// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  store: vi.fn(),
}));

vi.mock("@/lib/appFeedback.server", async () => {
  // Keep the real validation; only the rate limiter and the database are faked.
  const source = await vi.importActual<typeof import("@/lib/appFeedback.server")>("@/lib/appFeedback.server").catch(() => undefined);
  return { ...source, feedbackRateLimit: mocks.limit, storeFeedback: mocks.store };
});
vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/databaseRateLimit.server", () => ({ consumeDatabaseRateLimit: vi.fn() }));

import { POST } from "./route";

function request(body: unknown, init: { type?: string; raw?: string } = {}) {
  return new Request("https://example.test/api/feedback", {
    method: "POST",
    headers: { "Content-Type": init.type ?? "application/json", "x-forwarded-for": "203.0.113.9" },
    body: init.raw ?? JSON.stringify(body),
  });
}

const valid = { area: "map", rating: 4, message: "  Great map, but the route was hard to see.  ", locale: "de", screen: "map", appVersion: "1.0.1", platform: "android" };

describe("POST /api/feedback", () => {
  beforeEach(() => {
    mocks.limit.mockReset().mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: Date.now() + 1000 });
    mocks.store.mockReset().mockResolvedValue(undefined);
  });

  it("stores a trimmed message without an account and returns 201", async () => {
    const response = await POST(request(valid));
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.store).toHaveBeenCalledExactlyOnceWith({
      area: "map", rating: 4, message: "Great map, but the route was hard to see.",
      locale: "de", screen: "map", appVersion: "1.0.1", platform: "android",
    });
  });

  it("accepts a message with no rating and no context", async () => {
    const response = await POST(request({ area: "other", message: "Hello" }));
    expect(response.status).toBe(201);
    expect(mocks.store).toHaveBeenCalledWith({ area: "other", rating: null, message: "Hello", locale: null, screen: null, appVersion: null, platform: null });
  });

  it("drops fields that are not part of the contract (no identity can be smuggled in)", async () => {
    await POST(request({ ...valid, email: "a@example.test", userId: "u1", ip: "1.2.3.4", token: "x" }));
    const stored = mocks.store.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(stored).sort()).toEqual(["appVersion", "area", "locale", "message", "platform", "rating", "screen"]);
  });

  it.each([
    { ...valid, area: "billing" },
    { ...valid, message: "   " },
    { ...valid, message: "x".repeat(2001) },
    { ...valid, rating: 6 },
    { ...valid, rating: 2.5 },
    { ...valid, platform: "windows-phone" },
    { ...valid, screen: "<script>alert(1)</script>" },
    { ...valid, locale: "not a locale" },
    "just a string",
    null,
  ])("rejects invalid payloads: %j", async (body) => {
    const response = await POST(request(body));
    expect(response.status).toBe(400);
    expect(mocks.store).not.toHaveBeenCalled();
  });

  it("rejects non-JSON requests and oversized or broken bodies", async () => {
    expect((await POST(request(valid, { type: "text/plain" }))).status).toBe(415);
    expect((await POST(request(undefined, { raw: "{broken" }))).status).toBe(400);
    expect((await POST(request(undefined, { raw: JSON.stringify({ ...valid, message: "y".repeat(9000) }) }))).status).toBe(400);
    expect(mocks.store).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After when the sender is over the limit, and stores nothing", async () => {
    mocks.limit.mockResolvedValue({ success: false, limit: 5, remaining: 0, reset: Date.now() + 30_000 });
    const response = await POST(request(valid));
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(mocks.store).not.toHaveBeenCalled();
  });

  it("fails closed with 503 when the limiter or the database is unavailable", async () => {
    mocks.limit.mockRejectedValue(new Error("RATE_LIMIT_UNAVAILABLE"));
    expect((await POST(request(valid))).status).toBe(503);
    mocks.limit.mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: Date.now() + 1000 });
    mocks.store.mockRejectedValue(new Error("db down"));
    expect((await POST(request(valid))).status).toBe(503);
  });

  it("limits by the platform address, not by a caller-chosen forwarded one", async () => {
    vi.stubEnv("CITYWALK_DATABASE_RUNTIME", "hyperdrive");
    for (const chosen of ["198.51.100.1", "198.51.100.2"]) {
      const sent = request(valid);
      sent.headers.set("x-forwarded-for", `${chosen}, 203.0.113.9`);
      sent.headers.set("cf-connecting-ip", "203.0.113.9");
      await POST(sent);
    }
    expect(mocks.limit.mock.calls).toEqual([["203.0.113.9"], ["203.0.113.9"]]);
    vi.unstubAllEnvs();
  });
});
