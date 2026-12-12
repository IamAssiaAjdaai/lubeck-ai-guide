import { eq } from "drizzle-orm";

import { staffMemberships, user } from "@/db/authSchema";
import { getDb } from "@/db/client";
import { createCitywalkAuth } from "@/lib/auth/factory.server";

export type SuperAdminBootstrapInput = Readonly<{
  email: string;
  name: string;
  password: string;
}>;

export type SuperAdminBootstrapResult = Readonly<{
  status: "created" | "verified_existing" | "already_configured";
  userId: string;
}>;

export class SuperAdminBootstrapError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SuperAdminBootstrapError";
  }
}

export function readSuperAdminBootstrapInput(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): SuperAdminBootstrapInput {
  const email = environment.CITYWALK_ADMIN_EMAIL?.trim().toLowerCase();
  const name = environment.CITYWALK_ADMIN_NAME?.trim();
  const password = environment.CITYWALK_ADMIN_PASSWORD;

  if (!email || !email.includes("@")) {
    throw new SuperAdminBootstrapError(
      "CITYWALK_ADMIN_EMAIL must contain a valid email address.",
    );
  }
  if (!name) {
    throw new SuperAdminBootstrapError(
      "CITYWALK_ADMIN_NAME must be configured.",
    );
  }
  if (!password || password.length < 12 || password.length > 128) {
    throw new SuperAdminBootstrapError(
      "CITYWALK_ADMIN_PASSWORD must contain 12 to 128 characters.",
    );
  }

  return { email, name, password };
}

export async function createSuperAdmin(
  input: SuperAdminBootstrapInput,
): Promise<SuperAdminBootstrapResult> {
  const db = getDb();
  const [existingUser] = await db
    .select({ id: user.id, emailVerified: user.emailVerified })
    .from(user)
    .where(eq(user.email, input.email))
    .limit(1);

  if (existingUser) {
    const [membership] = await db
      .select({
        role: staffMemberships.role,
        active: staffMemberships.active,
        globalAccess: staffMemberships.globalAccess,
      })
      .from(staffMemberships)
      .where(eq(staffMemberships.userId, existingUser.id))
      .limit(1);

    if (
      membership?.role === "super_admin" &&
      membership.active &&
      membership.globalAccess
    ) {
      // Repairs a super admin created before #486, which stayed unverified and
      // got 403 at sign-in. Only an identity that already holds the active
      // global super-admin membership is touched; nothing is elevated.
      if (!existingUser.emailVerified) {
        await db
          .update(user)
          .set({ emailVerified: true, updatedAt: new Date() })
          .where(eq(user.id, existingUser.id));
        return { status: "verified_existing", userId: existingUser.id };
      }
      return { status: "already_configured", userId: existingUser.id };
    }

    throw new SuperAdminBootstrapError(
      "That email already belongs to an identity without the requested super-admin membership. Refusing to elevate it automatically.",
    );
  }

  // No verification email: this runs as a plain-Node CLI (no Next.js request),
  // and the email is asserted by the operator who holds the server's database
  // and environment access. It is marked verified below, together with the
  // membership, so the first super admin can sign in (issue #486).
  const bootstrapAuth = createCitywalkAuth({
    allowEmailSignUp: true,
    sendVerificationOnSignUp: false,
  });
  const result = await bootstrapAuth.api.signUpEmail({
    body: {
      email: input.email,
      name: input.name,
      password: input.password,
    },
  });

  if (!result?.user?.id) {
    throw new SuperAdminBootstrapError(
      "Better Auth did not create the requested identity.",
    );
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(user)
        .set({ emailVerified: true, updatedAt: new Date() })
        .where(eq(user.id, result.user.id));
      await tx.insert(staffMemberships).values({
        userId: result.user.id,
        role: "super_admin",
        active: true,
        globalAccess: true,
        createdByUserId: result.user.id,
      });
    });
  } catch (error) {
    // Avoid leaving a bootstrap-created traveler identity behind when the
    // CITYWALK membership write cannot complete.
    await db.delete(user).where(eq(user.id, result.user.id));
    throw error;
  }

  return { status: "created", userId: result.user.id };
}
