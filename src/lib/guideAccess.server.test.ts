import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ session: vi.fn(), grant: vi.fn(), inspect: vi.fn() }));
vi.mock("@/lib/auth/publicSession.server", () => ({ getPublicSession: mocks.session }));
vi.mock("@/lib/guideEntitlement.server", () => ({ hasVerifiedGuideEntitlement: mocks.grant }));
vi.mock("@/lib/databaseRateLimit.server", () => ({ inspectDatabaseRateLimit: mocks.inspect, consumeDatabaseRateLimit: vi.fn() }));
import { authorizeGuide } from "./guideAccess.server";
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv("CITYWALK_PAID_GUIDE_ENABLED", "true"); vi.stubEnv("CITYWALK_GUIDE_PROVIDER_APPROVED", "true"); vi.stubEnv("CITYWALK_PAID_GUIDE_DAILY_REQUEST_BUDGET", "10"); vi.stubEnv("GROQ_API_KEY", "synthetic");
  mocks.session.mockResolvedValue({ user: { id: "verified-owner" } }); mocks.grant.mockResolvedValue(true); mocks.inspect.mockResolvedValue({ success: true });
});
afterEach(() => vi.unstubAllEnvs());
describe("paid Guide fail-closed approvals and dependencies", () => {
  it.each(["CITYWALK_PAID_GUIDE_ENABLED", "CITYWALK_GUIDE_PROVIDER_APPROVED", "GROQ_API_KEY"])("requires %s independently", async key => {
    vi.stubEnv(key, ""); await expect(authorizeGuide(new Request("http://localhost"), "lubeck")).rejects.toMatchObject({ status: 503 }); expect(mocks.session).not.toHaveBeenCalled();
  });
  it.each(["", "0", "-1", "1001", "Infinity", "1.5", "1e2"])("rejects invalid deployment budget %s", async budget => {
    vi.stubEnv("CITYWALK_PAID_GUIDE_DAILY_REQUEST_BUDGET", budget); await expect(authorizeGuide(new Request("http://localhost"), "lubeck")).rejects.toMatchObject({ status: 503 });
  });
  it("never authorizes when the limit database fails", async () => { mocks.inspect.mockRejectedValue(new Error("unavailable")); await expect(authorizeGuide(new Request("http://localhost"), "lubeck")).rejects.toThrow(); });
  it("never authorizes when entitlement lookup fails", async () => { mocks.grant.mockRejectedValue(new Error("unavailable")); await expect(authorizeGuide(new Request("http://localhost"), "lubeck")).rejects.toThrow(); expect(mocks.inspect).not.toHaveBeenCalled(); });
  it("uses only server session identity, not caller paid or native claims", async () => {
    await authorizeGuide(new Request("http://localhost", { headers: { "X-Native-User": "forged", Origin: "https://web.example", Referer: "https://web.example", "User-Agent": "forged native" } }), "lubeck");
    expect(mocks.grant).toHaveBeenCalledWith("verified-owner", "lubeck");
  });
});
