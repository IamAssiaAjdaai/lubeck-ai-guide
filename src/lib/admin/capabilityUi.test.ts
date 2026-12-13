import { describe, expect, it } from "vitest";

import { canCreateCity, hasCapabilityInSomeCity, type StaffAccess } from "@/lib/admin/permissions";

const staff = (role: string, extra: Partial<StaffAccess> = {}): StaffAccess => ({
  membershipId: 1, userId: "u", role, active: true, globalAccess: false, cityIds: [1], ...extra,
} as StaffAccess);

describe("capability helpers for Admin UI (#512)", () => {
  it("lets only super admins and global admins create a city", () => {
    expect(canCreateCity(staff("super_admin", { cityIds: [] }))).toBe(true);
    expect(canCreateCity(staff("admin", { globalAccess: true }))).toBe(true);
    expect(canCreateCity(staff("admin"))).toBe(false);
    expect(canCreateCity(staff("content_editor", { globalAccess: true }))).toBe(false);
    expect(canCreateCity(staff("reviewer_publisher"))).toBe(false);
    expect(canCreateCity(staff("super_admin", { active: false }))).toBe(false);
  });

  it("requires the role capability and at least one reachable city", () => {
    expect(hasCapabilityInSomeCity(staff("content_editor"), "places:manage")).toBe(true);
    expect(hasCapabilityInSomeCity(staff("content_editor", { cityIds: [] }), "places:manage")).toBe(false);
    expect(hasCapabilityInSomeCity(staff("reviewer_publisher"), "places:manage")).toBe(false);
    expect(hasCapabilityInSomeCity(staff("reviewer_publisher"), "publishing:review")).toBe(true);
    expect(hasCapabilityInSomeCity(staff("super_admin", { cityIds: [] }), "media:manage")).toBe(true);
  });
});
