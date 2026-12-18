export const STAFF_ROLES = [
  "super_admin",
  "admin",
  "content_editor",
  "reviewer_publisher",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

/**
 * People who work for a partner (#488). Deliberately not staff roles: they have
 * no CMS capability, so every Admin page, action and API refuses them. What
 * they may do lives in `src/lib/partners/portal.server.ts`.
 */
export const PARTNER_ROLES = ["partner_editor", "partner_viewer"] as const;
export type PartnerRole = (typeof PARTNER_ROLES)[number];

export function isPartnerRole(value: unknown): value is PartnerRole {
  return PARTNER_ROLES.some((role) => role === value);
}

export const ADMIN_CAPABILITIES = [
  "admin:view",
  "staff:manage",
  "staff:manage_super_admin",
  "commerce:view",
  "cities:view",
  "cities:manage",
  "places:view",
  "places:manage",
  "tours:view",
  "tours:manage",
  "media:view",
  "media:manage",
  "sources:view",
  "sources:manage",
  "translations:view",
  "translations:manage",
  "marketing:view",
  "marketing:manage",
  "partners:view",
  "partners:manage",
  "publishing:review",
  "publishing:publish",
] as const;

export type AdminCapability = (typeof ADMIN_CAPABILITIES)[number];

const allCapabilities = new Set<AdminCapability>(ADMIN_CAPABILITIES);

export const ROLE_CAPABILITIES: Readonly<
  Record<StaffRole, ReadonlySet<AdminCapability>>
> = {
  super_admin: allCapabilities,
  admin: new Set([
    "admin:view",
    "staff:manage",
    "commerce:view",
    "cities:view",
    "cities:manage",
    "places:view",
    "places:manage",
    "tours:view",
    "tours:manage",
    "media:view",
    "media:manage",
    "sources:view",
    "sources:manage",
    "translations:view",
    "translations:manage",
    "marketing:view",
    "marketing:manage",
    "partners:view",
    "partners:manage",
    "publishing:review",
    "publishing:publish",
  ]),
  content_editor: new Set([
    "admin:view",
    "cities:view",
    "places:view",
    "places:manage",
    "tours:view",
    "tours:manage",
    "media:view",
    "media:manage",
    "sources:view",
    "sources:manage",
    "translations:view",
    "translations:manage",
    "marketing:view",
    "marketing:manage",
    "partners:view",
  ]),
  reviewer_publisher: new Set([
    "admin:view",
    "cities:view",
    "places:view",
    "tours:view",
    "media:view",
    "sources:view",
    "translations:view",
    "marketing:view",
    "partners:view",
    "publishing:review",
    "publishing:publish",
  ]),
};

export type StaffAccess = Readonly<{
  membershipId: number;
  userId: string;
  role: string;
  active: boolean;
  globalAccess: boolean;
  cityIds: readonly number[];
}>;

export function isStaffRole(value: string): value is StaffRole {
  return STAFF_ROLES.some((role) => role === value);
}
export function hasAdminCapability(
  role: string,
  capability: AdminCapability,
): boolean {
  return isStaffRole(role) && ROLE_CAPABILITIES[role].has(capability);
}

export function hasActiveStaffCapability(
  staff: StaffAccess | null | undefined,
  capability: AdminCapability,
): boolean {
  return Boolean(
    staff?.active && hasAdminCapability(staff.role, capability),
  );
}

export function hasCityCapability(
  staff: StaffAccess | null | undefined,
  cityId: number,
  capability: AdminCapability,
): boolean {
  if (!hasActiveStaffCapability(staff, capability)) {
    return false;
  }

  if (staff?.role === "super_admin" || staff?.globalAccess) {
    return true;
  }

  return staff?.cityIds.includes(cityId) ?? false;
}

/**
 * Mirrors the server rule for creating a city: `cities:manage` plus global
 * access. UI only; `createAuthorizedCity` stays authoritative.
 */
export function canCreateCity(staff: StaffAccess | null | undefined): boolean {
  return (
    hasActiveStaffCapability(staff, "cities:manage") &&
    (staff?.role === "super_admin" || Boolean(staff?.globalAccess))
  );
}

/** Whether `staff` may use `capability` in at least one city it can reach. */
export function hasCapabilityInSomeCity(
  staff: StaffAccess | null | undefined,
  capability: AdminCapability,
): boolean {
  if (!hasActiveStaffCapability(staff, capability)) return false;
  return staff?.role === "super_admin" || Boolean(staff?.globalAccess) || (staff?.cityIds.length ?? 0) > 0;
}

export function canManageStaffRole(
  actorRole: string,
  targetRole: string,
): boolean {
  if (!hasAdminCapability(actorRole, "staff:manage")) {
    return false;
  }

  return (
    targetRole !== "super_admin" ||
    hasAdminCapability(actorRole, "staff:manage_super_admin")
  );
}
