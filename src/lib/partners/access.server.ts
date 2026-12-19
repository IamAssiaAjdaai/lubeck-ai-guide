import "server-only";

import { eq } from "drizzle-orm";

import type { PartnerRow } from "@/db/schema";
import {
  AdminAuthorizationError,
  requireAuthenticatedUser,
  type AuthenticatedUser,
} from "@/lib/admin/authorization.server";
import { isPartnerRole, type PartnerRole } from "@/lib/admin/permissions";

export type PartnerContext = Readonly<{
  user: AuthenticatedUser;
  role: PartnerRole;
  partner: PartnerRow;
  /** Editors of a running partnership. Everyone else only reads. */
  canEdit: boolean;
}>;

/**
 * The one entry to the partner portal (#488). The partner always comes from the
 * signed-in membership, never from the request.
 */
export async function requirePartner(): Promise<PartnerContext> {
  const user = await requireAuthenticatedUser();
  const [{ getDb }, { staffMemberships }, { partnersTable }] = await Promise.all([
    import("@/db/client"), import("@/db/authSchema"), import("@/db/schema"),
  ]);
  const [row] = await getDb()
    .select({ role: staffMemberships.role, active: staffMemberships.active, partner: partnersTable })
    .from(staffMemberships)
    .innerJoin(partnersTable, eq(staffMemberships.partnerId, partnersTable.id))
    .where(eq(staffMemberships.userId, user.id))
    .limit(1);
  if (!row?.active || !isPartnerRole(row.role)) {
    throw new AdminAuthorizationError(403, "FORBIDDEN", "membership");
  }
  return { user, role: row.role, partner: row.partner, canEdit: row.role === "partner_editor" && !row.partner.endedAt };
}

/** Drafts and photos: editors only, also read-only after the partnership ended. */
export async function requirePartnerDraftAccess(): Promise<PartnerContext> {
  const context = await requirePartner();
  if (context.role !== "partner_editor") throw new AdminAuthorizationError(403, "FORBIDDEN", "capability");
  return context;
}

export async function requirePartnerEditor(): Promise<PartnerContext> {
  const context = await requirePartnerDraftAccess();
  if (!context.canEdit) throw new AdminAuthorizationError(403, "FORBIDDEN", "capability");
  return context;
}

/** For sign-in redirects only: whether this session belongs in the portal. */
export async function isPartnerSession(): Promise<boolean> {
  try {
    await requirePartner();
    return true;
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return false;
    throw error;
  }
}
