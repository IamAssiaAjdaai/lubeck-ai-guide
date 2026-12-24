// @vitest-environment node
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq, sql } from "drizzle-orm";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  tasks: [] as (() => Promise<void>)[],
  headers: new Headers(),
}));
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => mocks.tasks.push(task) }));
vi.mock("next/headers", () => ({ headers: async () => mocks.headers }));

import { closeDb, getDb } from "@/db/client";
import {
  account,
  session,
  staffAuditEvents,
  staffCityAccess,
  staffInvitations,
  staffMemberships,
  user,
} from "@/db/authSchema";
import { citiesTable } from "@/db/schema";
import {
  AdminAuthorizationError,
  requireAdminCapability,
  requireCityCapability,
  requireStaff,
  type AdminContext,
} from "@/lib/admin/authorization.server";
import {
  acceptStaffInvitation,
  changeStaffRole,
  changeStaffScope,
  createStaffInvitation,
  hashInvitationToken,
  listStaff,
  revokeStaffAccess,
  revokeStaffInvitation,
  STAFF_INVITATION_TTL_MS,
} from "@/lib/admin/staff/service.server";
import { createCitywalkAuth } from "@/lib/auth/factory.server";

const origin = "https://preview.example.test";
const secret = "synthetic-auth-secret-at-least-32-characters";
const password = "synthetic-staff-password-123";

describe.runIf(process.env.LIFECYCLE_DB_INTEGRATION === "1")("staff invitations (#485)", () => {
  let auth: ReturnType<typeof createCitywalkAuth>;
  let cityA: number;
  let cityB: number;
  let superAdmin: AdminContext;

  async function staffIdentity(role: "super_admin" | "admin" | "content_editor", cityIds: number[], globalAccess = false) {
    const id = randomUUID();
    await getDb().insert(user).values({ id, name: `Synthetic ${role}`, email: `${id}@example.test`, emailVerified: true });
    const [membership] = await getDb().insert(staffMemberships)
      .values({ userId: id, role, active: true, globalAccess }).returning();
    if (cityIds.length) await getDb().insert(staffCityAccess).values(cityIds.map((cityId) => ({ staffMembershipId: membership.id, cityId })));
    return {
      user: { id, email: `${id}@example.test`, name: `Synthetic ${role}` },
      staff: { membershipId: membership.id, userId: id, role, active: true, globalAccess, cityIds },
    } satisfies AdminContext;
  }

  async function signIn(email: string) {
    const response = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
    const cookie = (response.headers.get("set-cookie") ?? "").split(";")[0];
    return { status: response.status, cookie };
  }

  async function failure(task: Promise<unknown>) {
    try { await task; } catch (error) {
      const failed = error as { code?: string; status?: number };
      return error instanceof AdminAuthorizationError ? failed.status : failed.code;
    }
    return "resolved";
  }

  beforeAll(async () => {
    const target = new URL(process.env.DATABASE_URL!);
    if (target.hostname !== "127.0.0.1" || !/^\/cw_lifecycle_\d+$/.test(target.pathname)) throw new Error("Disposable loopback database required");
    vi.stubEnv("BETTER_AUTH_SECRET", secret);
    vi.stubEnv("BETTER_AUTH_URL", origin);
    auth = createCitywalkAuth();
    const suffix = randomUUID().slice(0, 8);
    [{ id: cityA }] = await getDb().insert(citiesTable).values({ slug: `staff-a-${suffix}`, name: "City A" }).returning({ id: citiesTable.id });
    [{ id: cityB }] = await getDb().insert(citiesTable).values({ slug: `staff-b-${suffix}`, name: "City B" }).returning({ id: citiesTable.id });
    superAdmin = await staffIdentity("super_admin", [], true);
  });

  beforeEach(() => { mocks.tasks = []; mocks.headers = new Headers(); });
  afterAll(async () => { await closeDb(); vi.unstubAllEnvs(); });

  it("invites a content editor who accepts, is verified, signs in and is limited to her city", async () => {
    const email = `Editor-${randomUUID()}@Example.test`;
    const invitation = await createStaffInvitation(superAdmin, { email, role: "content_editor", cityIds: [String(cityA)] });
    expect(invitation.email).toBe(email.toLowerCase());

    const [stored] = await getDb().select().from(staffInvitations).where(eq(staffInvitations.id, invitation.invitationId));
    expect(stored.tokenHash).toBe(hashInvitationToken(invitation.token));
    expect(JSON.stringify(stored)).not.toContain(invitation.token);
    const [created] = await getDb().select().from(staffAuditEvents).where(eq(staffAuditEvents.invitationId, invitation.invitationId));
    expect(created.event).toBe("invitation_created");
    expect(JSON.stringify(created.details)).not.toContain(invitation.token);
    // Nothing exists for the address until the emailed link is used.
    expect(await getDb().select().from(user).where(eq(user.email, invitation.email))).toHaveLength(0);

    const accepted = await acceptStaffInvitation({ token: invitation.token, name: "Synthetic Editor", password });
    const [identity] = await getDb().select().from(user).where(eq(user.id, accepted.userId));
    expect(identity.emailVerified).toBe(true);
    expect(identity.email).toBe(invitation.email);
    const [membership] = await getDb().select().from(staffMemberships).where(eq(staffMemberships.userId, accepted.userId));
    expect(membership).toMatchObject({ role: "content_editor", active: true, globalAccess: false });
    expect((await getDb().select().from(staffCityAccess).where(eq(staffCityAccess.staffMembershipId, membership.id))).map((row) => row.cityId)).toEqual([cityA]);
    const [after] = await getDb().select().from(staffInvitations).where(eq(staffInvitations.id, invitation.invitationId));
    expect(after.acceptedUserId).toBe(accepted.userId);

    const login = await signIn(invitation.email);
    expect(login.status).toBe(200);
    expect(mocks.tasks).toHaveLength(0);
    const [signedIn] = await getDb().select().from(staffMemberships).where(eq(staffMemberships.userId, accepted.userId));
    expect(signedIn.lastSignInAt).toBeInstanceOf(Date);

    // Server-side scope through the real session cookie.
    mocks.headers = new Headers({ cookie: login.cookie });
    await expect(requireCityCapability(cityA, "places:manage")).resolves.toBeTruthy();
    await expect(requireCityCapability(cityA, "tours:manage")).resolves.toBeTruthy();
    expect(await failure(requireCityCapability(cityB, "places:manage"))).toBe(403);
    expect(await failure(requireCityCapability(cityA, "publishing:publish"))).toBe(403);
    expect(await failure(requireAdminCapability("staff:manage"))).toBe(403);

    // The link is single-use.
    expect(await failure(acceptStaffInvitation({ token: invitation.token, name: "Again", password }))).toBe("INVITATION_INVALID");
  });

  it("refuses expired, revoked, replaced and unknown invitation links", async () => {
    const now = new Date();
    const expired = await createStaffInvitation(superAdmin, { email: `${randomUUID()}@example.test`, role: "content_editor", cityIds: [cityA] }, new Date(now.getTime() - STAFF_INVITATION_TTL_MS - 1000));
    expect(await failure(acceptStaffInvitation({ token: expired.token, name: "X", password }))).toBe("INVITATION_INVALID");

    const revoked = await createStaffInvitation(superAdmin, { email: `${randomUUID()}@example.test`, role: "reviewer_publisher", cityIds: [cityA] });
    await revokeStaffInvitation(superAdmin, revoked.invitationId);
    expect(await failure(acceptStaffInvitation({ token: revoked.token, name: "X", password }))).toBe("INVITATION_INVALID");

    const address = `${randomUUID()}@example.test`;
    const first = await createStaffInvitation(superAdmin, { email: address, role: "content_editor", cityIds: [cityA] });
    const second = await createStaffInvitation(superAdmin, { email: address, role: "content_editor", cityIds: [cityA] });
    expect(await failure(acceptStaffInvitation({ token: first.token, name: "X", password }))).toBe("INVITATION_INVALID");
    await expect(acceptStaffInvitation({ token: second.token, name: "Replaced", password })).resolves.toBeTruthy();

    expect(await failure(acceptStaffInvitation({ token: "A".repeat(43), name: "X", password }))).toBe("INVITATION_INVALID");
    for (const invitation of [expired, revoked]) {
      expect(await getDb().select().from(user).where(eq(user.email, invitation.email))).toHaveLength(0);
    }
  });

  it("never creates or touches a traveler account", async () => {
    const traveler = createCitywalkAuth({ allowEmailSignUp: true, sendVerificationOnSignUp: false });
    const travelerEmail = `${randomUUID()}@example.test`;
    const signup = await traveler.api.signUpEmail({ body: { email: travelerEmail, password, name: "Synthetic traveler" } });
    const [before] = await getDb().select().from(user).where(eq(user.id, signup.user.id));

    expect(await failure(createStaffInvitation(superAdmin, { email: travelerEmail.toUpperCase(), role: "content_editor", cityIds: [cityA] }))).toBe("EMAIL_IN_USE");

    // A traveler who signs up after the invite was sent is not converted either.
    const laterEmail = `${randomUUID()}@example.test`;
    const pending = await createStaffInvitation(superAdmin, { email: laterEmail, role: "content_editor", cityIds: [cityA] });
    const later = await traveler.api.signUpEmail({ body: { email: laterEmail, password, name: "Later traveler" } });
    expect(await failure(acceptStaffInvitation({ token: pending.token, name: "X", password: `${password}-other` }))).toBe("EMAIL_IN_USE");

    for (const id of [signup.user.id, later.user.id]) {
      expect(await getDb().select().from(staffMemberships).where(eq(staffMemberships.userId, id))).toHaveLength(0);
      expect(await getDb().select().from(account).where(eq(account.userId, id))).toHaveLength(1);
    }
    const [unchanged] = await getDb().select().from(user).where(eq(user.id, signup.user.id));
    expect(unchanged).toEqual(before);
    const [stillPending] = await getDb().select().from(staffInvitations).where(eq(staffInvitations.id, pending.invitationId));
    expect(stillPending.acceptedAt).toBeNull();
  });

  it("enforces role and city scope for the inviting actor on the server", async () => {
    const scopedAdmin = await staffIdentity("admin", [cityA]);
    const editor = await staffIdentity("content_editor", [cityA]);
    const email = () => `${randomUUID()}@example.test`;

    expect(await failure(createStaffInvitation(scopedAdmin, { email: email(), role: "content_editor", cityIds: [cityB] }))).toBe("FORBIDDEN_SCOPE");
    expect(await failure(createStaffInvitation(scopedAdmin, { email: email(), role: "content_editor", cityIds: [cityA, cityB] }))).toBe("FORBIDDEN_SCOPE");
    expect(await failure(createStaffInvitation(editor, { email: email(), role: "content_editor", cityIds: [cityA] }))).toBe("FORBIDDEN_TARGET");
    for (const role of ["admin", "super_admin", "unknown"]) {
      expect(await failure(createStaffInvitation(superAdmin, { email: email(), role, cityIds: [cityA] }))).toBe("INVALID_INPUT");
    }
    expect(await failure(createStaffInvitation(superAdmin, { email: email(), role: "content_editor", cityIds: [] }))).toBe("INVALID_INPUT");
    expect(await failure(createStaffInvitation(superAdmin, { email: email(), role: "content_editor", cityIds: [999999] }))).toBe("INVALID_INPUT");
    // The database refuses an admin invitation even if code is bypassed.
    await expect(getDb().execute(sql`INSERT INTO staff_invitations (email, role, token_hash, expires_at) VALUES ('x@example.test', 'admin', ${"a".repeat(64)}, now())`)).rejects.toThrow();

    await expect(createStaffInvitation(scopedAdmin, { email: email(), role: "reviewer_publisher", cityIds: [cityA] })).resolves.toBeTruthy();

    // A scoped admin sees and manages only staff wholly inside her cities,
    // never super admins and never herself.
    const outside = await staffIdentity("content_editor", [cityB]);
    const { staff } = await listStaff(scopedAdmin);
    expect(staff.some((member) => member.userId === outside.user.id)).toBe(false);
    expect(staff.some((member) => member.userId === superAdmin.user.id)).toBe(false);
    expect(await failure(changeStaffRole(scopedAdmin, outside.staff.membershipId, "reviewer_publisher"))).toBe("NOT_FOUND");
    expect(await failure(changeStaffRole(superAdmin, superAdmin.staff.membershipId, "content_editor"))).toBe("FORBIDDEN_TARGET");
    expect(await failure(changeStaffRole(scopedAdmin, scopedAdmin.staff.membershipId, "content_editor"))).toBe("FORBIDDEN_TARGET");
    expect(await failure(changeStaffScope(scopedAdmin, editor.staff.membershipId, [cityB]))).toBe("FORBIDDEN_SCOPE");
    expect(await failure(revokeStaffAccess(editor, scopedAdmin.staff.membershipId))).toBe("FORBIDDEN_TARGET");
  });

  it("changes role and scope with an audit trail, and revoking ends existing sessions", async () => {
    const invitation = await createStaffInvitation(superAdmin, { email: `${randomUUID()}@example.test`, role: "content_editor", cityIds: [cityA] });
    const { userId } = await acceptStaffInvitation({ token: invitation.token, name: "Synthetic Collaborator", password });
    const [membership] = await getDb().select().from(staffMemberships).where(eq(staffMemberships.userId, userId));

    await changeStaffRole(superAdmin, membership.id, "reviewer_publisher");
    await changeStaffScope(superAdmin, membership.id, [cityB]);
    const first = await signIn(invitation.email);
    const second = await signIn(invitation.email);
    expect([first.status, second.status]).toEqual([200, 200]);
    mocks.headers = new Headers({ cookie: first.cookie });
    await expect(requireCityCapability(cityB, "publishing:publish")).resolves.toBeTruthy();
    expect(await failure(requireCityCapability(cityA, "publishing:publish"))).toBe(403);
    expect(await failure(requireCityCapability(cityB, "places:manage"))).toBe(403);

    await revokeStaffAccess(superAdmin, membership.id);
    expect(await getDb().select().from(session).where(eq(session.userId, userId))).toHaveLength(0);
    for (const cookie of [first.cookie, second.cookie]) {
      mocks.headers = new Headers({ cookie });
      const error = await requireStaff().catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(AdminAuthorizationError);
      expect((error as AdminAuthorizationError).status).toBe(401);
    }
    // Signing in again gives an authenticated identity without staff access.
    const again = await signIn(invitation.email);
    mocks.headers = new Headers({ cookie: again.cookie });
    expect(await failure(requireStaff())).toBe(403);

    const events = await getDb().select().from(staffAuditEvents)
      .where(and(eq(staffAuditEvents.targetUserId, userId), eq(staffAuditEvents.actorUserId, superAdmin.user.id)));
    expect(events.map((event) => event.event).sort()).toEqual(["access_revoked", "role_changed", "scope_changed"]);
    expect(events.find((event) => event.event === "access_revoked")?.details).toMatchObject({ endedSessions: 2 });
    expect(JSON.stringify(events)).not.toContain(password);
  });
});
