// @vitest-environment node
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ tasks: [] as (() => Promise<void>)[] }));
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => mocks.tasks.push(task) }));

import { createCitywalkAuth } from "@/lib/auth/factory.server";
import { closeDb, getDb } from "@/db/client";
import { staffMemberships, user } from "@/db/authSchema";

const origin = "https://preview.example.test";
const secret = "synthetic-auth-secret-at-least-32-characters";
const password = "synthetic-super-admin-password";

// Runs the real `npm run admin:create-super` CLI as a separate plain-Node process,
// the way an operator bootstraps the first staff identity on a clean database.
function runCreateSuperCli(email: string) {
  const result = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "-s", "admin:create-super"], {
    env: {
      ...process.env,
      BETTER_AUTH_SECRET: secret,
      BETTER_AUTH_URL: origin,
      CITYWALK_ADMIN_EMAIL: email,
      CITYWALK_ADMIN_NAME: "Synthetic Super Admin",
      CITYWALK_ADMIN_PASSWORD: password,
    },
    encoding: "utf8",
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe.runIf(process.env.LIFECYCLE_DB_INTEGRATION === "1")("admin:create-super on a clean database (#486)", () => {
  let auth: ReturnType<typeof createCitywalkAuth>;

  beforeAll(() => {
    const target = new URL(process.env.DATABASE_URL!);
    if (target.hostname !== "127.0.0.1" || !/^\/cw_lifecycle_\d+$/.test(target.pathname)) throw new Error("Disposable loopback database required");
    vi.stubEnv("BETTER_AUTH_SECRET", secret);
    vi.stubEnv("BETTER_AUTH_URL", origin);
    // The admin sign-in uses the normal auth instance, with public email sign-up rules.
    auth = createCitywalkAuth();
  });

  afterAll(async () => { await closeDb(); vi.unstubAllEnvs(); });

  it("creates a verified, active global super admin who can sign in", async () => {
    const email = `${randomUUID()}@example.test`;

    const created = runCreateSuperCli(email);
    expect(created.output).toContain("Created active global CITYWALK super admin.");
    expect(created.status).toBe(0);
    expect(created.output).not.toContain(password);

    const [identity] = await getDb().select().from(user).where(eq(user.email, email));
    expect(identity.emailVerified).toBe(true);
    const [membership] = await getDb().select().from(staffMemberships).where(eq(staffMemberships.userId, identity.id));
    expect(membership).toMatchObject({ role: "super_admin", active: true, globalAccess: true });

    const signin = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
    expect(signin.status).toBe(200);
    expect(signin.headers.get("set-cookie")).toMatch(/session_token=/);
    // A verified identity never triggers a verification email on sign-in.
    expect(mocks.tasks).toHaveLength(0);
  });

  it("is idempotent for the configured super admin and still lets it sign in", async () => {
    const email = `${randomUUID()}@example.test`;
    expect(runCreateSuperCli(email).status).toBe(0);

    const again = runCreateSuperCli(email);
    expect(again.status).toBe(0);
    expect(again.output).toContain("The active global CITYWALK super admin is already configured.");
    expect(await getDb().select().from(user).where(eq(user.email, email))).toHaveLength(1);

    const signin = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
    expect(signin.status).toBe(200);
  });

  // Recreates the pre-#486 state: an unverified identity, optionally holding a staff membership.
  async function unverifiedIdentity(membership?: { role: "super_admin" | "content_editor"; active: boolean; globalAccess: boolean }) {
    const email = `${randomUUID()}@example.test`;
    const signup = await createCitywalkAuth({ allowEmailSignUp: true, sendVerificationOnSignUp: false })
      .api.signUpEmail({ body: { email, password, name: "Synthetic staff" } });
    if (membership) {
      await getDb().insert(staffMemberships).values({ userId: signup.user.id, createdByUserId: signup.user.id, ...membership });
    }
    const [row] = await getDb().select().from(user).where(eq(user.id, signup.user.id));
    expect(row.emailVerified).toBe(false);
    return { email, id: signup.user.id };
  }

  it("repairs a super admin created before the fix: re-running verifies it so it can sign in", async () => {
    const { email, id } = await unverifiedIdentity({ role: "super_admin", active: true, globalAccess: true });
    expect((await auth.api.signInEmail({ body: { email, password }, asResponse: true })).status).toBe(403);
    mocks.tasks = [];

    const repaired = runCreateSuperCli(email);
    expect(repaired.status).toBe(0);
    expect(repaired.output).toContain("Verified the email of the existing active global CITYWALK super admin");

    const [row] = await getDb().select().from(user).where(eq(user.id, id));
    expect(row.emailVerified).toBe(true);
    expect((await auth.api.signInEmail({ body: { email, password }, asResponse: true })).status).toBe(200);

    const again = runCreateSuperCli(email);
    expect(again.output).toContain("The active global CITYWALK super admin is already configured.");
  });

  it.each([
    ["a traveler with no staff membership", undefined],
    ["an inactive super admin", { role: "super_admin" as const, active: false, globalAccess: true }],
    ["a non-global super admin", { role: "super_admin" as const, active: true, globalAccess: false }],
    ["a content editor", { role: "content_editor" as const, active: true, globalAccess: true }],
  ])("refuses and leaves %s unverified and unchanged", async (_label, membership) => {
    const { email, id } = await unverifiedIdentity(membership);
    const before = await getDb().select().from(staffMemberships).where(eq(staffMemberships.userId, id));

    const refused = runCreateSuperCli(email);
    expect(refused.status).toBe(1);
    expect(refused.output).toContain("Refusing to elevate it automatically.");

    const [row] = await getDb().select().from(user).where(eq(user.id, id));
    expect(row.emailVerified).toBe(false);
    expect(await getDb().select().from(staffMemberships).where(eq(staffMemberships.userId, id))).toEqual(before);
  });

  it("still keeps normal traveler sign-up unverified (no change to public sign-up)", async () => {
    // Synthetic email-provider settings so the traveler verification send can be scheduled.
    vi.stubEnv("RESEND_API_KEY", "synthetic-provider-key");
    vi.stubEnv("CITYWALK_EMAIL_FROM", "account@example.test");
    const traveler = createCitywalkAuth({ allowEmailSignUp: true });
    const email = `${randomUUID()}@example.test`;
    mocks.tasks = [];
    await traveler.api.signUpEmail({ body: { email, password, name: "Synthetic traveler" } });
    const [row] = await getDb().select().from(user).where(eq(user.email, email));
    expect(row.emailVerified).toBe(false);
    // Traveler sign-up still schedules its verification email.
    expect(mocks.tasks.length).toBeGreaterThan(0);
    mocks.tasks = [];
    const signin = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
    expect(signin.status).toBe(403);
  });
});
