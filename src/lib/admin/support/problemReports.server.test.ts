import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => {
  const values = vi.fn().mockResolvedValue(undefined);
  return {
    values,
    insert: vi.fn(() => ({ values })),
    requireStaff: vi.fn(),
    requireAdminCapability: vi.fn(),
    consumeDatabaseRateLimit: vi.fn(),
  };
});
vi.mock("@/db/client", () => ({ getDb: () => ({ insert: mocks.insert }) }));
vi.mock("@/lib/admin/authorization.server", () => ({ requireStaff: mocks.requireStaff, requireAdminCapability: mocks.requireAdminCapability }));
vi.mock("@/lib/databaseRateLimit.server", () => ({ consumeDatabaseRateLimit: mocks.consumeDatabaseRateLimit }));

import { listOpenProblemReports, resolveProblemReport, submitProblemReport } from "@/lib/admin/support/problemReports.server";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireStaff.mockResolvedValue({ user: { id: "staff-1" } });
  mocks.consumeDatabaseRateLimit.mockResolvedValue({ success: true });
});

describe("problem reports", () => {
  it("stores the sanitized admin path, the message and the reporter", async () => {
    await submitProblemReport({ page: "/admin/places?city=1&token=secret", message: " Map is blank " });
    expect(mocks.values).toHaveBeenCalledWith({ reporterUserId: "staff-1", pagePath: "/admin/places?city=1", message: "Map is blank" });
  });

  it("refuses when rate-limited and stores nothing", async () => {
    mocks.consumeDatabaseRateLimit.mockResolvedValueOnce({ success: false });
    await expect(submitProblemReport({ page: "/admin", message: "x" })).rejects.toThrow(/several reports/);
    expect(mocks.values).not.toHaveBeenCalled();
  });

  it("requires staff to report", async () => {
    mocks.requireStaff.mockRejectedValueOnce(new Error("UNAUTHENTICATED"));
    await expect(submitProblemReport({ page: "/admin", message: "x" })).rejects.toThrow("UNAUTHENTICATED");
  });

  it("limits the inbox and resolving to super admins", async () => {
    mocks.requireAdminCapability.mockRejectedValue(new Error("FORBIDDEN"));
    await expect(listOpenProblemReports()).rejects.toThrow("FORBIDDEN");
    await expect(resolveProblemReport("00000000-0000-0000-0000-000000000000")).rejects.toThrow("FORBIDDEN");
    expect(mocks.requireAdminCapability).toHaveBeenCalledWith("staff:manage_super_admin");
  });
});
