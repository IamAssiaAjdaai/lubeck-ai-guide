import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { acceptStaffInvitationAction } = vi.hoisted(() => ({
  acceptStaffInvitationAction: vi.fn(),
}));

vi.mock("@/app/admin/invite/actions", () => ({ acceptStaffInvitationAction }));

import { AcceptStaffInvitationForm } from "@/components/admin/AcceptStaffInvitationForm";

const token = "T".repeat(43);

describe("AcceptStaffInvitationForm", () => {
  beforeEach(() => {
    acceptStaffInvitationAction.mockReset();
    window.history.replaceState(null, "", `/admin/invite#token=${token}`);
  });
  afterEach(cleanup);

  // React StrictMode runs effects twice in development. The second run must not
  // discard the token the first run already read and removed from the address bar.
  it("keeps the emailed token under StrictMode and removes it from the address bar", async () => {
    render(<StrictMode><AcceptStaffInvitationForm /></StrictMode>);

    expect(await screen.findByLabelText("Name")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(window.location.hash).toBe("");
    expect(window.location.pathname).toBe("/admin/invite");
  });

  it("submits the token in the request body, never the URL", async () => {
    acceptStaffInvitationAction.mockResolvedValue({ ok: true });
    render(<StrictMode><AcceptStaffInvitationForm /></StrictMode>);

    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Synthetic Editor" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "synthetic-password-123" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "synthetic-password-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Create staff account" }));

    await waitFor(() => expect(acceptStaffInvitationAction).toHaveBeenCalledWith(token, "Synthetic Editor", "synthetic-password-123"));
    expect(await screen.findByRole("status")).toBeTruthy();
  });

  it("shows the invalid-link message when the link has no token", async () => {
    window.history.replaceState(null, "", "/admin/invite");
    render(<StrictMode><AcceptStaffInvitationForm /></StrictMode>);

    expect((await screen.findByRole("alert")).textContent).toContain("invalid, expired or already used");
  });
});
