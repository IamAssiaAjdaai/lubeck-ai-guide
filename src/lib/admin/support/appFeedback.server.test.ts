import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => {
  const limit = vi.fn().mockResolvedValue([]);
  const orderBy = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ orderBy }));
  return { limit, orderBy, select: vi.fn(() => ({ from })), requireAdminCapability: vi.fn() };
});
vi.mock("@/db/client", () => ({ getDb: () => ({ select: mocks.select }) }));
vi.mock("@/lib/admin/authorization.server", () => ({ requireAdminCapability: mocks.requireAdminCapability }));

import { listRecentAppFeedback } from "@/lib/admin/support/appFeedback.server";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdminCapability.mockResolvedValue({});
});

describe("app feedback inbox", () => {
  it("is limited to super admins and reads nothing when refused", async () => {
    mocks.requireAdminCapability.mockRejectedValueOnce(new Error("FORBIDDEN"));
    await expect(listRecentAppFeedback()).rejects.toThrow("FORBIDDEN");
    expect(mocks.requireAdminCapability).toHaveBeenCalledWith("staff:manage_super_admin");
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("returns at most 100 newest rows and selects no identity columns", async () => {
    await listRecentAppFeedback();
    expect(mocks.limit).toHaveBeenCalledWith(100);
    const columns = Object.keys((mocks.select.mock.calls[0] as unknown as [Record<string, unknown>])[0]).sort();
    expect(columns).toEqual(["appVersion", "area", "createdAt", "id", "locale", "message", "platform", "rating", "screen"]);
  });
});
