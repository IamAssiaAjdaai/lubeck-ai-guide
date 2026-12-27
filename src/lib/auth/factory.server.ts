import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { eq } from "drizzle-orm";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { AUTH_MIN_PASSWORD_LENGTH, AUTH_MAX_PASSWORD_LENGTH } from "@citywalk/traveler-core";

import * as authSchema from "@/db/authSchema";
import { getDb } from "@/db/client";
import { getBetterAuthEnvironment } from "@/lib/auth/env";
import { allowAuthEmailAttempt, authIpAddressHeaders, authRateLimitStorage } from "@/lib/auth/rateLimit";
import { getCitywalkSocialAuthConfiguration } from "@/lib/auth/socialProviders.server";
import { getStaffHosts } from "@/lib/staffHosts";

export const AUTH_ROUTE_PATH = "/api/auth";
export const PUBLIC_EMAIL_SIGN_UP_ENABLED = true;
export const NATIVE_AUTH_TRUSTED_ORIGINS = ["citywalk://", "citywalk://*"] as const;

// The Expo plugin's browser hop accepts any HTTPS address; limit it to our providers.
const SIGN_IN_PROVIDER_ORIGINS = new Set(["https://accounts.google.com", "https://appleid.apple.com"]);

type CreateAuthOptions = Readonly<{
  allowEmailSignUp?: boolean;
  // Off only for the operator-run staff bootstrap, which runs outside a Next.js
  // request and marks the operator-supplied email verified itself.
  sendVerificationOnSignUp?: boolean;
}>;

export function createCitywalkAuth(
  options: CreateAuthOptions = {},
) {
  const environment = getBetterAuthEnvironment();
  // Sign-in also runs on the admin and partner addresses. Cookies stay per
  // address; emailed links keep using the canonical baseURL.
  const staffHosts = getStaffHosts();
  const socialAuth = getCitywalkSocialAuthConfiguration();
  const hasSocialProviders =
    Boolean(socialAuth.socialProviders.google) ||
    Boolean(socialAuth.socialProviders.apple);
  const ipAddressHeaders = authIpAddressHeaders();

  return betterAuth({
    appName: "CITYWALK",
    baseURL: environment.baseURL,
    basePath: AUTH_ROUTE_PATH,
    secret: environment.secret,
    trustedOrigins: [
      ...NATIVE_AUTH_TRUSTED_ORIGINS,
      ...socialAuth.trustedOrigins,
      ...(staffHosts ? [staffHosts.admin, staffHosts.partner] : []),
    ],
    plugins: [expo()],
    // On the Worker, do not depend on the library's NODE_ENV check.
    rateLimit: {
      ...(process.env.CITYWALK_DATABASE_RUNTIME === "hyperdrive" ? { enabled: true } : {}),
      customStorage: authRateLimitStorage,
    },
    ...(ipAddressHeaders ? { advanced: { ipAddress: { ipAddressHeaders } } } : {}),
    ...(hasSocialProviders
      ? { socialProviders: socialAuth.socialProviders }
      : {}),
    emailVerification: {
      sendVerificationEmail: async (data, request) =>
        (await import("./lifecycle/email.server")).sendEmailVerificationEmail(data, request),
      sendOnSignUp: options.sendVerificationOnSignUp ?? true,
      sendOnSignIn: true,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60,
    },
    account: {
      accountLinking: {
        enabled: true,
        disableImplicitLinking: true,
        trustedProviders: ["google", "apple"],
      },
    },
    // The factory also supports the existing plain-Node admin bootstrap. Load
    // Next/server-only recovery dependencies only for a recovery request.
    hooks: { before: createAuthMiddleware(async ctx => {
      if (!await allowAuthEmailAttempt(ctx.path, ctx.body?.email)) {
        throw new APIError("TOO_MANY_REQUESTS", { code: "RATE_LIMITED", message: "Request temporarily unavailable." });
      }
      if (ctx.path === "/expo-authorization-proxy") {
        const target = URL.parse(String(ctx.query?.authorizationURL));
        if (!target || !SIGN_IN_PROVIDER_ORIGINS.has(target.origin)) {
          throw new APIError("BAD_REQUEST", { message: "Invalid authorizationURL" });
        }
      }
      if (ctx.path !== "/request-password-reset" && ctx.path !== "/reset-password") return;
      return (await import("./lifecycle/hooks.server")).lifecycleBefore(ctx);
    }) },
    // Library warnings can contain account identifiers. Lifecycle logs use safe codes only.
    logger: { disabled: true },
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: authSchema,
      transaction: true,
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !options.allowEmailSignUp,
      minPasswordLength: AUTH_MIN_PASSWORD_LENGTH,
      maxPasswordLength: AUTH_MAX_PASSWORD_LENGTH,
      autoSignIn: false,
      requireEmailVerification: true,
      sendResetPassword: async (data, request) => (await import("./lifecycle/email.server")).sendPasswordResetEmail(data, request),
      resetPasswordTokenExpiresIn: 30 * 60,
      revokeSessionsOnPasswordReset: true,
    },
    databaseHooks: {
      session: {
        create: {
          // Staff list "last sign-in" (#485). Matches no row for non-staff users.
          after: async (created) => {
            try {
              await getDb()
                .update(authSchema.staffMemberships)
                .set({ lastSignInAt: new Date() })
                .where(eq(authSchema.staffMemberships.userId, created.userId));
            } catch {
              // Bookkeeping only: never fail a sign-in because of it.
            }
          },
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
  });
}
