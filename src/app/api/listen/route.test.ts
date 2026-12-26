// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ limit: vi.fn(), find: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/databaseRateLimit.server", () => ({ consumeDatabaseRateLimit: mocks.limit }));
vi.mock("@/lib/listen/partnerStop.server", () => ({
  LISTEN_EVENTS: ["scan", "play", "complete"], findPartnerStop: mocks.find, countListenEvent: mocks.count,
}));

import { POST } from "@/app/api/listen/route";

const valid = { city: "lubeck", place: "hall", locale: "en", event: "play" };
const post = async (body: unknown, headers: Record<string, string> = {}) =>
  (await POST(new Request("https://example.test/api/listen", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }))).status;

describe("listening totals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.limit.mockResolvedValue({ success: true });
    mocks.find.mockResolvedValue({ placeId: 1, partnerId: 2 });
  });

  it("counts an event of a partner stop", async () => {
    expect(await post(valid)).toBe(204);
    expect(mocks.count).toHaveBeenCalledExactlyOnceWith({ placeId: 1, partnerId: 2 }, "play", "en");
  });

  it("refuses invalid, foreign, unknown and excessive requests", async () => {
    for (const body of ["{", "null", { ...valid, event: "x" }, { ...valid, locale: "xx" }, { ...valid, place: "../x" }, {}]) {
      expect(await post(body)).toBe(400);
    }
    expect(await post("x".repeat(501))).toBe(413);
    expect(await post(valid, { "Sec-Fetch-Site": "cross-site" })).toBe(403);
    mocks.find.mockResolvedValueOnce(undefined);
    expect(await post(valid)).toBe(404);
    mocks.limit.mockResolvedValueOnce({ success: false });
    expect(await post(valid)).toBe(429);
    mocks.limit.mockRejectedValueOnce(new Error("down"));
    expect(await post(valid)).toBe(503);
    expect(mocks.count).not.toHaveBeenCalled();
  });

  it("limits by the platform address, not by a caller-chosen forwarded one", async () => {
    vi.stubEnv("CITYWALK_DATABASE_RUNTIME", "hyperdrive");
    for (const chosen of ["198.51.100.1", "198.51.100.2"]) {
      await post(valid, { "x-forwarded-for": `${chosen}, 203.0.113.9`, "cf-connecting-ip": "203.0.113.9" });
    }
    expect(mocks.limit.mock.calls.map(([input]) => input.identifier)).toEqual(["203.0.113.9", "203.0.113.9"]);
    vi.unstubAllEnvs();
  });
});
