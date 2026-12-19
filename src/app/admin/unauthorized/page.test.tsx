import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ outcome: vi.fn(), partner: vi.fn(async () => false) }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`redirect:${href}`);
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/admin/AdminLogoutButton", () => ({
  AdminLogoutButton: () => <button type="button">Sign out</button>,
}));
vi.mock("@/lib/admin/authorization.server", () => ({
  getAdminAccessOutcome: mocks.outcome,
}));

vi.mock("@/lib/auth/env", () => ({ getBetterAuthEnvironment: () => ({ baseURL: "https://citywalk.example" }) }));
vi.mock("@/lib/partners/access.server", () => ({ isPartnerSession: mocks.partner }));

import AdminUnauthorizedPage from "./page";

const staffContext = {
  kind: "authorized",
  context: {
    user: { id: "editor-1", email: "editor@example.com", name: "Editor" },
    staff: { membershipId: 1, userId: "editor-1", role: "content_editor", active: true, globalAccess: false, cityIds: [1] },
  },
} as const;

function open(reason?: string) {
  return AdminUnauthorizedPage({ searchParams: Promise.resolve(reason ? { reason } : {}) });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("admin not-allowed page", () => {
  it("explains a city-scope refusal to signed-in staff and offers a way back into Admin", async () => {
    mocks.outcome.mockResolvedValue(staffContext);
    render(await open("scope"));
    expect(screen.getByRole("heading", { name: "City access required" })).toBeInTheDocument();
    expect(screen.getByText(/belongs to a city outside the cities assigned to your staff account/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Admin" })).toHaveAttribute("href", "/admin");
  });

  it("tells signed-in staff that their role, not their staff status, is the limit", async () => {
    mocks.outcome.mockResolvedValue(staffContext);
    render(await open("capability"));
    expect(screen.getByRole("heading", { name: "Your role can’t open this page" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Staff access required" })).not.toBeInTheDocument();
    expect(screen.getByText("Your staff role does not include this section or action. Ask an administrator if you need it.")).toBeInTheDocument();
  });

  it("keeps sending staff without a refusal reason back to Admin", async () => {
    mocks.outcome.mockResolvedValue(staffContext);
    await expect(open()).rejects.toThrow("redirect:/admin");
  });

  it("does not let a non-staff account see the scope wording", async () => {
    mocks.outcome.mockResolvedValue({ kind: "forbidden" });
    render(await open("scope"));
    expect(screen.getByText("This signed-in account does not have an active CITYWALK staff membership.")).toBeInTheDocument();
    expect(screen.queryByText(/outside the cities assigned/i)).not.toBeInTheDocument();
  });

  it("sends partner accounts to their own page (#488)", async () => {
    mocks.outcome.mockResolvedValue({ kind: "forbidden" });
    mocks.partner.mockResolvedValueOnce(true);
    await expect(open()).rejects.toThrow("redirect:/partner");
  });

  it("sends signed-out visitors to login", async () => {
    mocks.outcome.mockResolvedValue({ kind: "unauthenticated" });
    await expect(open("scope")).rejects.toThrow("redirect:/admin/login");
  });
});
