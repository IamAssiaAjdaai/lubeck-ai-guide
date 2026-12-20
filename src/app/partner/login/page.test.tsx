import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requirePartner: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => { throw new Error(`redirect:${href}`); },
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/partners/access.server", () => ({ requirePartner: mocks.requirePartner }));

import { AdminAuthorizationError } from "@/lib/admin/authorization.server";
import PartnerLoginPage from "./page";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("partner sign-in page", () => {
  it("opens the portal for a signed-in partner", async () => {
    mocks.requirePartner.mockResolvedValue({});
    await expect(PartnerLoginPage()).rejects.toThrow("redirect:/partner");
  });

  it("asks a visitor to sign in", async () => {
    mocks.requirePartner.mockRejectedValue(new AdminAuthorizationError(401, "UNAUTHENTICATED"));
    render(await PartnerLoginPage());
    expect(screen.getByRole("heading", { name: "Partner sign in" })).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("explains another account and offers to sign out instead of looping", async () => {
    mocks.requirePartner.mockRejectedValue(new AdminAuthorizationError(403, "FORBIDDEN", "membership"));
    render(await PartnerLoginPage());
    expect(screen.getByRole("heading", { name: "This is not a partner account" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  });
});
