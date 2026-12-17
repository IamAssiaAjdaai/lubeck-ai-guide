"use server";

import {
  acceptStaffInvitation,
  StaffManagementError,
} from "@/lib/admin/staff/service.server";

export type AcceptInvitationResult =
  | Readonly<{ ok: true }>
  | Readonly<{ ok: false; error: "INVITATION_INVALID" | "EMAIL_IN_USE" | "INVALID_INPUT" | "FAILED" }>;

// Public by design: the 256-bit emailed token is the credential. It arrives in
// the request body (never a URL) and only its hash is compared.
export async function acceptStaffInvitationAction(
  token: string,
  name: string,
  password: string,
): Promise<AcceptInvitationResult> {
  try {
    await acceptStaffInvitation({ token, name, password });
    return { ok: true };
  } catch (error) {
    if (error instanceof StaffManagementError &&
        (error.code === "INVITATION_INVALID" || error.code === "EMAIL_IN_USE" || error.code === "INVALID_INPUT")) {
      return { ok: false, error: error.code };
    }
    // Never echo internal errors, tokens or addresses.
    console.warn("[staff-invitation] accept_failed");
    return { ok: false, error: "FAILED" };
  }
}
