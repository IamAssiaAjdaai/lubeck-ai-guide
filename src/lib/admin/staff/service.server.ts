import { createHash, randomBytes, randomUUID } from "node:crypto";

import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { AUTH_MAX_PASSWORD_LENGTH, AUTH_MIN_PASSWORD_LENGTH } from "@citywalk/traveler-core";

import {
  account,
  session,
  staffAuditEvents,
  staffCityAccess,
  staffInvitationCityAccess,
  staffInvitations,
  staffMemberships,
  user,
} from "@/db/authSchema";
import { getDb } from "@/db/client";
import { citiesTable, partnersTable } from "@/db/schema";
import type { AdminContext } from "@/lib/admin/authorization.server";
import {
  canManageStaffRole,
  hasActiveStaffCapability,
  hasCityCapability,
  isPartnerRole,
  PARTNER_ROLES,
  type PartnerRole,
  type StaffAccess,
} from "@/lib/admin/permissions";

// Roles an admin may hand out through invites and role changes (#485).
// super_admin and admin are never granted from the UI.
export const INVITABLE_STAFF_ROLES = ["content_editor", "reviewer_publisher"] as const;
export type InvitableStaffRole = (typeof INVITABLE_STAFF_ROLES)[number] | PartnerRole;

export const STAFF_INVITATION_TTL_MS = 72 * 60 * 60 * 1000;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;

export type StaffManagementErrorCode =
  | "INVALID_INPUT"
  | "FORBIDDEN_SCOPE"
  | "FORBIDDEN_TARGET"
  | "EMAIL_IN_USE"
  | "NOT_FOUND"
  | "INVITATION_INVALID";

export class StaffManagementError extends Error {
  constructor(readonly code: StaffManagementErrorCode) {
    super(code);
    this.name = "StaffManagementError";
  }
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function normalizeStaffEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!email || email.length > MAX_EMAIL_LENGTH || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email)) {
    throw new StaffManagementError("INVALID_INPUT");
  }
  return email;
}

export function parseInvitableRole(value: unknown): InvitableStaffRole {
  const role = [...INVITABLE_STAFF_ROLES, ...PARTNER_ROLES].find((candidate) => candidate === value);
  if (!role) throw new StaffManagementError("INVALID_INPUT");
  return role;
}

export function parseCityIds(values: readonly unknown[]): number[] {
  const ids = [...new Set(values.map((value) => Number(value)))];
  if (ids.length === 0 || ids.length > 100 || ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
    throw new StaffManagementError("INVALID_INPUT");
  }
  return ids.sort((a, b) => a - b);
}

function requireManager(actor: AdminContext): StaffAccess {
  if (!hasActiveStaffCapability(actor.staff, "staff:manage")) {
    throw new StaffManagementError("FORBIDDEN_TARGET");
  }
  return actor.staff;
}

// Every granted city must be inside the actor's own staff:manage scope.
async function assertGrantableCities(tx: Tx, actor: StaffAccess, cityIds: readonly number[]) {
  const existing = await tx
    .select({ id: citiesTable.id })
    .from(citiesTable)
    .where(inArray(citiesTable.id, [...cityIds]));
  if (existing.length !== cityIds.length) throw new StaffManagementError("INVALID_INPUT");
  if (!cityIds.every((cityId) => hasCityCapability(actor, cityId, "staff:manage"))) {
    throw new StaffManagementError("FORBIDDEN_SCOPE");
  }
}

/** A partner invite needs a running partner in a city the actor manages (#488). */
async function grantablePartner(tx: Tx, actor: StaffAccess, value: unknown): Promise<number> {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new StaffManagementError("INVALID_INPUT");
  const [partner] = await tx
    .select({ cityId: partnersTable.cityId, endedAt: partnersTable.endedAt })
    .from(partnersTable)
    .where(eq(partnersTable.id, id))
    .limit(1);
  if (!partner || partner.endedAt) throw new StaffManagementError("INVALID_INPUT");
  if (!hasCityCapability(actor, partner.cityId, "staff:manage") || !hasCityCapability(actor, partner.cityId, "partners:manage")) {
    throw new StaffManagementError("FORBIDDEN_SCOPE");
  }
  return id;
}

/** Partner people belong to their partner's city when deciding who may manage them. */
async function partnerCityIds(db: Pick<ReturnType<typeof getDb>, "select">, partnerId: number): Promise<number[]> {
  const rows = await db.select({ cityId: partnersTable.cityId }).from(partnersTable).where(eq(partnersTable.id, partnerId));
  return rows.map(({ cityId }) => cityId);
}

function canSeeAll(actor: StaffAccess) {
  return actor.role === "super_admin" || actor.globalAccess;
}

async function audit(
  tx: Tx,
  entry: Omit<typeof staffAuditEvents.$inferInsert, "id" | "occurredAt">,
) {
  await tx.insert(staffAuditEvents).values(entry);
}

export type StaffInvitationCreated = Readonly<{
  invitationId: string;
  email: string;
  role: InvitableStaffRole;
  expiresAt: Date;
  // Returned once so the caller can email it. Never stored, logged or audited.
  token: string;
}>;

export async function createStaffInvitation(
  actor: AdminContext,
  input: Readonly<{ email: unknown; role: unknown; cityIds: readonly unknown[]; partnerId?: unknown }>,
  now: Date = new Date(),
): Promise<StaffInvitationCreated> {
  const manager = requireManager(actor);
  const email = normalizeStaffEmail(input.email);
  const role = parseInvitableRole(input.role);
  const cityIds = isPartnerRole(role) ? [] : parseCityIds(input.cityIds);
  if (!canManageStaffRole(manager.role, role)) throw new StaffManagementError("FORBIDDEN_TARGET");

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + STAFF_INVITATION_TTL_MS);

  const invitationId = await getDb().transaction(async (tx) => {
    const partnerId = isPartnerRole(role) ? await grantablePartner(tx, manager, input.partnerId) : null;
    if (cityIds.length > 0) await assertGrantableCities(tx, manager, cityIds);
    // Any existing identity (traveler or staff) is left untouched: refuse.
    const [existing] = await tx
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.email}) = ${email}`)
      .limit(1);
    if (existing) throw new StaffManagementError("EMAIL_IN_USE");

    // A new invite replaces an earlier open one for the same address.
    const replaced = await tx
      .update(staffInvitations)
      .set({ revokedAt: now, revokedByUserId: actor.user.id })
      .where(and(
        eq(staffInvitations.email, email),
        isNull(staffInvitations.acceptedAt),
        isNull(staffInvitations.revokedAt),
      ))
      .returning({ id: staffInvitations.id });
    for (const { id } of replaced) {
      await audit(tx, {
        event: "invitation_revoked",
        actorUserId: actor.user.id,
        invitationId: id,
        details: { reason: "replaced" },
      });
    }

    const [created] = await tx
      .insert(staffInvitations)
      .values({
        email,
        role,
        partnerId,
        tokenHash: hashInvitationToken(token),
        invitedByUserId: actor.user.id,
        expiresAt,
        createdAt: now,
      })
      .returning({ id: staffInvitations.id });
    if (cityIds.length > 0) {
      await tx
        .insert(staffInvitationCityAccess)
        .values(cityIds.map((cityId) => ({ invitationId: created.id, cityId })));
    }
    await audit(tx, {
      event: "invitation_created",
      actorUserId: actor.user.id,
      invitationId: created.id,
      details: { role, cityIds, ...(partnerId ? { partnerId } : {}), expiresAt: expiresAt.toISOString() },
    });
    return created.id;
  });

  return { invitationId, email, role, expiresAt, token };
}

async function loadInvitationScope(invitationId: string) {
  const [invitation] = await getDb()
    .select({ partnerId: staffInvitations.partnerId })
    .from(staffInvitations)
    .where(eq(staffInvitations.id, invitationId));
  if (invitation?.partnerId) return partnerCityIds(getDb(), invitation.partnerId);
  const rows = await getDb()
    .select({ cityId: staffInvitationCityAccess.cityId })
    .from(staffInvitationCityAccess)
    .where(eq(staffInvitationCityAccess.invitationId, invitationId));
  return rows.map(({ cityId }) => cityId);
}

export async function revokeStaffInvitation(
  actor: AdminContext,
  invitationId: string,
  now: Date = new Date(),
) {
  const manager = requireManager(actor);
  if (!/^[0-9a-f-]{36}$/i.test(invitationId)) throw new StaffManagementError("NOT_FOUND");
  const cityIds = await loadInvitationScope(invitationId);
  if (!canSeeAll(manager) &&
      (cityIds.length === 0 || !cityIds.every((id) => hasCityCapability(manager, id, "staff:manage")))) {
    throw new StaffManagementError("NOT_FOUND");
  }
  await getDb().transaction(async (tx) => {
    const [revoked] = await tx
      .update(staffInvitations)
      .set({ revokedAt: now, revokedByUserId: actor.user.id })
      .where(and(
        eq(staffInvitations.id, invitationId),
        isNull(staffInvitations.acceptedAt),
        isNull(staffInvitations.revokedAt),
      ))
      .returning({ id: staffInvitations.id });
    if (!revoked) throw new StaffManagementError("NOT_FOUND");
    await audit(tx, {
      event: "invitation_revoked",
      actorUserId: actor.user.id,
      invitationId,
      details: { reason: "revoked" },
    });
  });
}

type CredentialFactory = Readonly<{
  hashPassword: (password: string) => Promise<string>;
  generateId: (model: "user" | "account") => string;
}>;

async function betterAuthCredentials(): Promise<CredentialFactory> {
  const { getAuth } = await import("@/lib/auth/server");
  const context = await getAuth().$context;
  return {
    // The same configured hasher Better Auth uses to verify email/password sign-in.
    hashPassword: (password) => context.password.hash(password),
    generateId: (model) => {
      const id = context.generateId({ model });
      return typeof id === "string" && id ? id : randomUUID();
    },
  };
}

export type StaffInvitationAccepted = Readonly<{ userId: string; email: string }>;

// Creates a new staff identity from an emailed invite. The email is marked
// verified here and only here: following the emailed link proves ownership.
// It never signs up through the public traveler flow and never touches an
// existing account.
export async function acceptStaffInvitation(
  input: Readonly<{ token: unknown; name: unknown; password: unknown }>,
  options: Readonly<{ now?: Date; credentials?: CredentialFactory }> = {},
): Promise<StaffInvitationAccepted> {
  const now = options.now ?? new Date();
  const token = typeof input.token === "string" ? input.token : "";
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new StaffManagementError("INVITATION_INVALID");
  if (!name || name.length > MAX_NAME_LENGTH ||
      password.length < AUTH_MIN_PASSWORD_LENGTH || password.length > AUTH_MAX_PASSWORD_LENGTH) {
    throw new StaffManagementError("INVALID_INPUT");
  }

  const credentials = options.credentials ?? await betterAuthCredentials();
  // Hash before the transaction: it is deliberately slow.
  const passwordHash = await credentials.hashPassword(password);
  const tokenHash = hashInvitationToken(token);

  try {
    return await getDb().transaction(async (tx) => {
      const [invitation] = await tx
        .select()
        .from(staffInvitations)
        .where(eq(staffInvitations.tokenHash, tokenHash))
        .for("update")
        .limit(1);
      if (!invitation || invitation.acceptedAt || invitation.revokedAt ||
          invitation.expiresAt.getTime() <= now.getTime()) {
        throw new StaffManagementError("INVITATION_INVALID");
      }
      const cityRows = await tx
        .select({ cityId: staffInvitationCityAccess.cityId })
        .from(staffInvitationCityAccess)
        .where(eq(staffInvitationCityAccess.invitationId, invitation.id));
      if (cityRows.length === 0 && !invitation.partnerId) throw new StaffManagementError("INVITATION_INVALID");

      const [existing] = await tx
        .select({ id: user.id })
        .from(user)
        .where(sql`lower(${user.email}) = ${invitation.email}`)
        .limit(1);
      if (existing) throw new StaffManagementError("EMAIL_IN_USE");

      const userId = credentials.generateId("user");
      await tx.insert(user).values({
        id: userId,
        name,
        email: invitation.email,
        emailVerified: true,
      });
      await tx.insert(account).values({
        id: credentials.generateId("account"),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      });
      const [membership] = await tx
        .insert(staffMemberships)
        .values({
          userId,
          role: invitation.role,
          partnerId: invitation.partnerId,
          active: true,
          globalAccess: false,
          createdByUserId: invitation.invitedByUserId,
        })
        .returning({ id: staffMemberships.id });
      if (cityRows.length > 0) {
        await tx.insert(staffCityAccess).values(
          cityRows.map(({ cityId }) => ({ staffMembershipId: membership.id, cityId })),
        );
      }
      await tx
        .update(staffInvitations)
        .set({ acceptedAt: now, acceptedUserId: userId })
        .where(eq(staffInvitations.id, invitation.id));
      await audit(tx, {
        event: "invitation_accepted",
        actorUserId: userId,
        targetUserId: userId,
        invitationId: invitation.id,
        details: {
          role: invitation.role,
          cityIds: cityRows.map(({ cityId }) => cityId),
          ...(invitation.partnerId ? { partnerId: invitation.partnerId } : {}),
        },
      });
      return { userId, email: invitation.email };
    });
  } catch (error) {
    if (error instanceof StaffManagementError) throw error;
    // A concurrent sign-up or accept for the same address hit the unique email.
    if ((error as { cause?: { code?: string }; code?: string })?.code === "23505" ||
        (error as { cause?: { code?: string } })?.cause?.code === "23505") {
      throw new StaffManagementError("EMAIL_IN_USE");
    }
    throw error;
  }
}

type TargetMembership = Readonly<{
  id: number;
  userId: string;
  role: string;
  active: boolean;
  globalAccess: boolean;
  partnerId: number | null;
  cityIds: number[];
}>;

async function loadManageableTarget(tx: Tx, actor: AdminContext, membershipId: number): Promise<TargetMembership> {
  const manager = requireManager(actor);
  if (!Number.isSafeInteger(membershipId) || membershipId <= 0) throw new StaffManagementError("NOT_FOUND");
  const [target] = await tx
    .select()
    .from(staffMemberships)
    .where(eq(staffMemberships.id, membershipId))
    .for("update")
    .limit(1);
  if (!target) throw new StaffManagementError("NOT_FOUND");
  const cityIds = target.partnerId ? await partnerCityIds(tx, target.partnerId) : (await tx
    .select({ cityId: staffCityAccess.cityId })
    .from(staffCityAccess)
    .where(eq(staffCityAccess.staffMembershipId, target.id))).map(({ cityId }) => cityId);

  const visible = canSeeAll(manager) ||
    (!target.globalAccess && cityIds.length > 0 &&
      cityIds.every((cityId) => hasCityCapability(manager, cityId, "staff:manage")));
  if (!visible) throw new StaffManagementError("NOT_FOUND");
  // No self-service changes, no changes to super admins, and only roles the
  // actor may manage.
  if (target.userId === actor.user.id || target.role === "super_admin" ||
      !canManageStaffRole(manager.role, target.role)) {
    throw new StaffManagementError("FORBIDDEN_TARGET");
  }
  return { ...target, cityIds };
}

export async function changeStaffRole(actor: AdminContext, membershipId: number, role: unknown) {
  const nextRole = parseInvitableRole(role);
  await getDb().transaction(async (tx) => {
    const target = await loadManageableTarget(tx, actor, membershipId);
    if (!target.active) throw new StaffManagementError("FORBIDDEN_TARGET");
    if (target.role === nextRole) return;
    // Nobody moves between the CITYWALK team and a partner: that needs a new invitation.
    if (isPartnerRole(target.role) !== isPartnerRole(nextRole)) throw new StaffManagementError("FORBIDDEN_TARGET");
    await tx.update(staffMemberships).set({ role: nextRole }).where(eq(staffMemberships.id, target.id));
    await audit(tx, {
      event: "role_changed",
      actorUserId: actor.user.id,
      targetUserId: target.userId,
      details: { from: target.role, to: nextRole },
    });
  });
}

export async function changeStaffScope(actor: AdminContext, membershipId: number, cityIdsInput: readonly unknown[]) {
  const cityIds = parseCityIds(cityIdsInput);
  await getDb().transaction(async (tx) => {
    const target = await loadManageableTarget(tx, actor, membershipId);
    if (!target.active || target.partnerId) throw new StaffManagementError("FORBIDDEN_TARGET");
    await assertGrantableCities(tx, actor.staff, cityIds);
    await tx.delete(staffCityAccess).where(eq(staffCityAccess.staffMembershipId, target.id));
    await tx.insert(staffCityAccess).values(cityIds.map((cityId) => ({ staffMembershipId: target.id, cityId })));
    // Scope is now exactly these cities, even for a former global member.
    await tx.update(staffMemberships).set({ globalAccess: false }).where(eq(staffMemberships.id, target.id));
    await audit(tx, {
      event: "scope_changed",
      actorUserId: actor.user.id,
      targetUserId: target.userId,
      details: { from: target.globalAccess ? "global" : target.cityIds, to: cityIds },
    });
  });
}

// Deactivates the membership and ends every existing session of that identity.
export async function revokeStaffAccess(actor: AdminContext, membershipId: number) {
  await getDb().transaction(async (tx) => {
    const target = await loadManageableTarget(tx, actor, membershipId);
    if (!target.active) return;
    await tx.update(staffMemberships).set({ active: false }).where(eq(staffMemberships.id, target.id));
    const ended = await tx.delete(session).where(eq(session.userId, target.userId)).returning({ id: session.id });
    await audit(tx, {
      event: "access_revoked",
      actorUserId: actor.user.id,
      targetUserId: target.userId,
      details: { role: target.role, endedSessions: ended.length },
    });
  });
}

export type StaffListEntry = Readonly<{
  membershipId: number;
  userId: string;
  name: string;
  email: string;
  role: string;
  globalAccess: boolean;
  cityIds: number[];
  partnerName: string | null;
  active: boolean;
  lastSignInAt: Date | null;
  manageable: boolean;
}>;

export type PendingInvitationEntry = Readonly<{
  id: string;
  email: string;
  role: string;
  cityIds: number[];
  partnerName: string | null;
  expiresAt: Date;
  expired: boolean;
  createdAt: Date;
}>;

export async function listStaff(actor: AdminContext, now: Date = new Date()) {
  const manager = requireManager(actor);
  const db = getDb();
  const members = await db
    .select({
      membershipId: staffMemberships.id,
      userId: staffMemberships.userId,
      name: user.name,
      email: user.email,
      role: staffMemberships.role,
      globalAccess: staffMemberships.globalAccess,
      active: staffMemberships.active,
      lastSignInAt: staffMemberships.lastSignInAt,
      partnerName: partnersTable.name,
      partnerCityId: partnersTable.cityId,
    })
    .from(staffMemberships)
    .innerJoin(user, eq(user.id, staffMemberships.userId))
    .leftJoin(partnersTable, eq(partnersTable.id, staffMemberships.partnerId))
    .orderBy(asc(user.name));
  const scopes = await db.select().from(staffCityAccess);
  const cityIdsByMembership = new Map<number, number[]>();
  for (const row of scopes) {
    cityIdsByMembership.set(row.staffMembershipId, [...(cityIdsByMembership.get(row.staffMembershipId) ?? []), row.cityId]);
  }
  const inScope = (globalAccess: boolean, cityIds: number[]) =>
    canSeeAll(manager) ||
    (!globalAccess && cityIds.length > 0 && cityIds.every((id) => hasCityCapability(manager, id, "staff:manage")));

  const staff: StaffListEntry[] = members
    .map(({ partnerCityId, ...member }) => ({
      ...member,
      cityIds: partnerCityId ? [partnerCityId] : (cityIdsByMembership.get(member.membershipId) ?? []).sort((a, b) => a - b),
    }))
    .filter((member) => inScope(member.globalAccess, member.cityIds))
    .map((member) => ({
      ...member,
      manageable: member.userId !== actor.user.id && member.role !== "super_admin" &&
        canManageStaffRole(manager.role, member.role),
    }));

  const invitations = await db
    .select({
      id: staffInvitations.id,
      email: staffInvitations.email,
      role: staffInvitations.role,
      expiresAt: staffInvitations.expiresAt,
      createdAt: staffInvitations.createdAt,
      partnerName: partnersTable.name,
      partnerCityId: partnersTable.cityId,
    })
    .from(staffInvitations)
    .leftJoin(partnersTable, eq(partnersTable.id, staffInvitations.partnerId))
    .where(and(isNull(staffInvitations.acceptedAt), isNull(staffInvitations.revokedAt)))
    .orderBy(desc(staffInvitations.createdAt));
  const invitationScopes = invitations.length
    ? await db.select().from(staffInvitationCityAccess)
      .where(inArray(staffInvitationCityAccess.invitationId, invitations.map(({ id }) => id)))
    : [];
  const pending: PendingInvitationEntry[] = invitations
    .map(({ partnerCityId, ...invitation }) => ({
      ...invitation,
      cityIds: partnerCityId ? [partnerCityId] : invitationScopes.filter((row) => row.invitationId === invitation.id).map(({ cityId }) => cityId).sort((a, b) => a - b),
      expired: invitation.expiresAt.getTime() <= now.getTime(),
    }))
    .filter((invitation) => inScope(false, invitation.cityIds));

  const cities = await db
    .select({ id: citiesTable.id, slug: citiesTable.slug })
    .from(citiesTable)
    .orderBy(asc(citiesTable.slug));
  const grantableCities = cities.filter(({ id }) => hasCityCapability(manager, id, "staff:manage"));

  const grantablePartners = (await db
    .select({ id: partnersTable.id, name: partnersTable.name, cityId: partnersTable.cityId })
    .from(partnersTable)
    .where(isNull(partnersTable.endedAt))
    .orderBy(asc(partnersTable.name)))
    .filter(({ cityId }) => hasCityCapability(manager, cityId, "staff:manage") && hasCityCapability(manager, cityId, "partners:manage"));

  return { staff, pending, cities, grantableCities, grantablePartners };
}

// Records the newest sign-in of a staff identity; a no-op for any other user.
export async function recordStaffSignIn(userId: string, at: Date = new Date()) {
  await getDb()
    .update(staffMemberships)
    .set({ lastSignInAt: at })
    .where(eq(staffMemberships.userId, userId));
}
