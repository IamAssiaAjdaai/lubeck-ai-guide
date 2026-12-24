import {
  boolean,
  check,
  index,
  jsonb,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

import { citiesTable, partnersTable } from "@/db/schema";

function createTimestamps() {
  return {
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  };
}

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  ...createTimestamps(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ...createTimestamps(),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    ...createTimestamps(),
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...createTimestamps(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const externalAccountErasureJobs = pgTable(
  "external_account_erasure_jobs",
  {
    id: serial("id").primaryKey(),
    provider: text("provider").notNull(),
    externalCustomerId: text("external_customer_id").notNull(),
    attempts: integer("attempts").default(0).notNull(),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true }),
    lastError: text("last_error"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    ...createTimestamps(),
  },
  (table) => [
    uniqueIndex("external_account_erasure_jobs_provider_customer_unique").on(
      table.provider,
      table.externalCustomerId,
    ),
    index("external_account_erasure_jobs_pending_idx").on(
      table.completedAt,
      table.nextAttemptAt,
    ),
  ],
);

export const passkey = pgTable(
  "passkey",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull(),
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: boolean("backed_up").notNull(),
    transports: text("transports"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    aaguid: text("aaguid"),
  },
  (table) => [
    index("passkey_user_id_idx").on(table.userId),
    uniqueIndex("passkey_credential_id_unique").on(table.credentialID),
  ],
);

export const twoFactor = pgTable(
  "twoFactor",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(true),
    failedVerificationCount: integer("failed_verification_count").default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("two_factor_user_id_unique").on(table.userId),
  ],
);

export const staffRoleEnum = pgEnum("staff_role", [
  "super_admin",
  "admin",
  "content_editor",
  "reviewer_publisher",
  // #488: partner portal only. These roles hold no CMS capability at all.
  "partner_editor",
  "partner_viewer",
]);

export const staffMemberships = pgTable(
  "staff_memberships",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: staffRoleEnum("role").notNull(),
    active: boolean("active").default(true).notNull(),
    globalAccess: boolean("global_access").default(false).notNull(),
    // Set exactly for partner roles: the one partner this person works for.
    partnerId: integer("partner_id").references(() => partnersTable.id, { onDelete: "restrict" }),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    // Written on each new session of a staff identity (#485 staff list).
    lastSignInAt: timestamp("last_sign_in_at", { withTimezone: true }),
    ...createTimestamps(),
  },
  (table) => [
    uniqueIndex("staff_memberships_user_id_unique").on(table.userId),
    index("staff_memberships_active_idx").on(table.active),
    index("staff_memberships_partner_id_idx").on(table.partnerId),
    // Compared as text: a new enum value cannot be used in the migration that adds it.
    check(
      "staff_memberships_partner_scope",
      sql`(${table.role}::text IN ('partner_editor', 'partner_viewer')) = (${table.partnerId} IS NOT NULL) AND NOT (${table.partnerId} IS NOT NULL AND ${table.globalAccess})`,
    ),
  ],
);

export const staffCityAccess = pgTable(
  "staff_city_access",
  {
    staffMembershipId: integer("staff_membership_id")
      .notNull()
      .references(() => staffMemberships.id, { onDelete: "cascade" }),
    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.staffMembershipId, table.cityId] }),
    index("staff_city_access_city_id_idx").on(table.cityId),
  ],
);

// Staff invitations (#485). Only a SHA-256 hash of the emailed token is stored.
// Accepting creates a new, verified staff identity; it never converts an
// existing (traveler or staff) account.
export const staffInvitations = pgTable(
  "staff_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    role: staffRoleEnum("role").notNull(),
    partnerId: integer("partner_id").references(() => partnersTable.id, { onDelete: "restrict" }),
    tokenHash: text("token_hash").notNull(),
    invitedByUserId: text("invited_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedUserId: text("accepted_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedByUserId: text("revoked_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("staff_invitations_token_hash_unique").on(table.tokenHash),
    uniqueIndex("staff_invitations_pending_email_unique")
      .on(table.email)
      .where(sql`${table.acceptedAt} IS NULL AND ${table.revokedAt} IS NULL`),
    index("staff_invitations_created_at_idx").on(table.createdAt),
    check(
      "staff_invitations_invitable_role",
      sql`${table.role}::text IN ('content_editor', 'reviewer_publisher', 'partner_editor', 'partner_viewer')`,
    ),
    check(
      "staff_invitations_partner_scope",
      sql`(${table.role}::text IN ('partner_editor', 'partner_viewer')) = (${table.partnerId} IS NOT NULL)`,
    ),
    check("staff_invitations_email_normalized", sql`${table.email} = lower(btrim(${table.email}))`),
    check("staff_invitations_token_hash_shape", sql`${table.tokenHash} ~ '^[a-f0-9]{64}$'`),
    check(
      "staff_invitations_single_outcome",
      sql`NOT (${table.acceptedAt} IS NOT NULL AND ${table.revokedAt} IS NOT NULL)`,
    ),
  ],
);

export const staffInvitationCityAccess = pgTable(
  "staff_invitation_city_access",
  {
    invitationId: uuid("invitation_id")
      .notNull()
      .references(() => staffInvitations.id, { onDelete: "cascade" }),
    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.invitationId, table.cityId] }),
    index("staff_invitation_city_access_city_id_idx").on(table.cityId),
  ],
);

export const staffAuditEventEnum = pgEnum("staff_audit_event", [
  "invitation_created",
  "invitation_revoked",
  "invitation_accepted",
  "role_changed",
  "scope_changed",
  "access_revoked",
]);

// Append-only staff audit trail. Details never hold tokens, passwords or hashes.
export const staffAuditEvents = pgTable(
  "staff_audit_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    event: staffAuditEventEnum("event").notNull(),
    actorUserId: text("actor_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    targetUserId: text("target_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    invitationId: uuid("invitation_id").references(() => staffInvitations.id, {
      onDelete: "set null",
    }),
    details: jsonb("details").$type<Record<string, unknown>>().default({}).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("staff_audit_events_occurred_at_idx").on(table.occurredAt),
    index("staff_audit_events_target_user_idx").on(table.targetUserId),
    check("staff_audit_events_details_object", sql`jsonb_typeof(${table.details}) = 'object'`),
  ],
);

export type PasskeyRow = typeof passkey.$inferSelect;
export type TwoFactorRow = typeof twoFactor.$inferSelect;
export type AuthUserRow = typeof user.$inferSelect;
export type StaffMembershipRow = typeof staffMemberships.$inferSelect;
export type StaffCityAccessRow = typeof staffCityAccess.$inferSelect;
export type StaffInvitationRow = typeof staffInvitations.$inferSelect;
export type StaffAuditEventRow = typeof staffAuditEvents.$inferSelect;

// #517 "Report a problem" from the Admin shell; read by super admins only.
// The page reference is sanitized before storage (path + allowlisted query).
export const staffProblemReports = pgTable(
  "staff_problem_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterUserId: text("reporter_user_id").references(() => user.id, { onDelete: "set null" }),
    pagePath: text("page_path").notNull(),
    message: text("message").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedByUserId: text("resolved_by_user_id").references(() => user.id, { onDelete: "set null" }),
  },
  (table) => [
    index("staff_problem_reports_open_idx").on(table.createdAt).where(sql`${table.resolvedAt} IS NULL`),
    check("staff_problem_reports_page_path_shape", sql`${table.pagePath} ~ '^/admin(/|$)' AND char_length(${table.pagePath}) <= 500`),
    check("staff_problem_reports_message_length", sql`char_length(${table.message}) BETWEEN 1 AND 2000`),
  ],
);
