import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAdminAccessOutcome: vi.fn(),
  countAwaitingReview: vi.fn(),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/admin/authorization.server", () => ({
  getAdminAccessOutcome: mocks.getAdminAccessOutcome,
}));
vi.mock("@/lib/admin/content/publishingQueue.server", () => ({
  countAwaitingReview: mocks.countAwaitingReview,
}));
vi.mock("@/components/admin/AdminShell", () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => children,
}));

import ProtectedAdminLayout from "./layout";

describe("protected admin routes", () => {
  it("redirects unauthenticated visitors before rendering preview children", async () => {
    mocks.getAdminAccessOutcome.mockResolvedValue({ kind: "unauthenticated" });

    await expect(
      ProtectedAdminLayout({ children: <p>Unpublished preview</p> }),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith("/admin/login");
  });

  it("passes the review count to the shell", async () => {
    const context = { user: { id: "u", email: "r@example.test", name: "R" }, staff: { role: "reviewer_publisher" } };
    mocks.getAdminAccessOutcome.mockResolvedValue({ kind: "authorized", context });
    mocks.countAwaitingReview.mockResolvedValue(3);
    const shell = await ProtectedAdminLayout({ children: <p>Admin</p> });
    expect(mocks.countAwaitingReview).toHaveBeenCalledWith(context.staff);
    expect(shell.props).toMatchObject({ context, reviewCount: 3 });
  });

  it("still renders Admin when the review count fails", async () => {
    const context = { user: { id: "u", email: "r@example.test", name: "R" }, staff: { role: "reviewer_publisher" } };
    mocks.getAdminAccessOutcome.mockResolvedValue({ kind: "authorized", context });
    mocks.countAwaitingReview.mockRejectedValue(new Error("db down"));
    const shell = await ProtectedAdminLayout({ children: <p>Admin</p> });
    expect(shell.props).toMatchObject({ reviewCount: null });
  });
});
