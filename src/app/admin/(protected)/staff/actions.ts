"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  AdminAuthorizationError,
  requireAdminCapability,
} from "@/lib/admin/authorization.server";
import {
  changeStaffRole,
  changeStaffScope,
  createStaffInvitation,
  revokeStaffAccess,
  revokeStaffInvitation,
  StaffManagementError,
} from "@/lib/admin/staff/service.server";

const STAFF_PATH = "/admin/staff";

function errorCode(error: unknown): string {
  if (error instanceof StaffManagementError) return error.code;
  if (error instanceof AdminAuthorizationError) return "FORBIDDEN_TARGET";
  if ((error as { code?: string })?.code === "UNAVAILABLE") return "EMAIL_UNAVAILABLE";
  return "FAILED";
}

async function run(task: () => Promise<string>) {
  let destination: string;
  try {
    destination = `${STAFF_PATH}?saved=${await task()}`;
    revalidatePath(STAFF_PATH);
  } catch (error) {
    destination = `${STAFF_PATH}?error=${errorCode(error)}`;
  }
  redirect(destination);
}

export async function inviteStaffAction(formData: FormData) {
  await run(async () => {
    // Roles, scopes and the actor come from the server session only.
    const actor = await requireAdminCapability("staff:manage");
    const email = await import("@/lib/auth/lifecycle/email.server");
    email.assertStaffInvitationEmailConfigured();
    const invitation = await createStaffInvitation(actor, {
      email: formData.get("email"),
      role: formData.get("role"),
      cityIds: formData.getAll("cityIds"),
      partnerId: formData.get("partnerId"),
    });
    await email.sendStaffInvitationEmail(invitation);
    return "invited";
  });
}

export async function revokeInvitationAction(invitationId: string) {
  await run(async () => {
    await revokeStaffInvitation(await requireAdminCapability("staff:manage"), invitationId);
    return "invitation_revoked";
  });
}

export async function changeStaffRoleAction(membershipId: number, formData: FormData) {
  await run(async () => {
    await changeStaffRole(await requireAdminCapability("staff:manage"), membershipId, formData.get("role"));
    return "role_changed";
  });
}

export async function changeStaffScopeAction(membershipId: number, formData: FormData) {
  await run(async () => {
    await changeStaffScope(await requireAdminCapability("staff:manage"), membershipId, formData.getAll("cityIds"));
    return "scope_changed";
  });
}

export async function revokeStaffAccessAction(membershipId: number) {
  await run(async () => {
    await revokeStaffAccess(await requireAdminCapability("staff:manage"), membershipId);
    return "access_revoked";
  });
}
