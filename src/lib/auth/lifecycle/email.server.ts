import "server-only";
import { after } from "next/server";
import { isSharedLocale, t } from "@citywalk/i18n";
import { getBetterAuthEnvironment } from "../env";
import { staffLinkOrigin } from "@/lib/staffHosts";
import { LifecycleError } from "./rateLimit.server";

type AuthEmailInput = Readonly<{
  user: Readonly<{ email: string }>;
}>;

type VerificationEmailInput = AuthEmailInput & Readonly<{
  url: string;
}>;

function allowsInsecureAccountE2eOrigin(origin: string) {
  if (
    process.env.CI !== "true" ||
    process.env.CITYWALK_ACCOUNT_E2E_ALLOW_HTTP_ORIGIN !== "1"
  ) {
    return false;
  }
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

function authEmailConfiguration() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.CITYWALK_EMAIL_FROM?.trim();
  // Bare sender address on an operator-verified CITYWALK domain; never a user input.
  if (!key || !from || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(from)) {
    throw new LifecycleError("UNAVAILABLE");
  }
  const origin = getBetterAuthEnvironment().baseURL;
  if (
    new URL(origin).protocol !== "https:" &&
    process.env.NODE_ENV !== "development" &&
    process.env.NODE_ENV !== "test" &&
    !allowsInsecureAccountE2eOrigin(origin)
  ) {
    throw new LifecycleError("UNAVAILABLE");
  }
  return { key, from, origin };
}

export function resetEmailConfiguration() {
  return authEmailConfiguration();
}

export function deletionEmailConfiguration() {
  return authEmailConfiguration();
}

function requestLocale(request?: Request) {
  const selected = request?.headers.get("x-citywalk-locale");
  return isSharedLocale(selected) ? selected : "en";
}

function trustedVerificationUrl(value: string, origin: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new LifecycleError("UNAVAILABLE");
  }
  const expectedOrigin = new URL(origin).origin;
  if (url.origin !== expectedOrigin || url.pathname !== "/api/auth/verify-email") {
    throw new LifecycleError("UNAVAILABLE");
  }
  return url.toString();
}

async function sendResendEmail(input: {
  key: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  failureCode: string;
}) {
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${input.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: input.from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
    });
    if (!result.ok) throw new Error("delivery-failed");
    // Provider acceptance is not inbox delivery. Never return a delivery claim.
  } catch {
    // Never log recipient, provider body, token, URL or Error object.
    console.warn(`[account-lifecycle] ${input.failureCode}`);
  }
}

export async function sendPasswordResetEmail(
  input: AuthEmailInput & Readonly<{ token: string }>,
  request?: Request,
) {
  // Schedule after the response: provider latency cannot reveal account existence.
  authEmailConfiguration();
  after(() => deliverPasswordResetEmail(input, request));
}

export async function deliverPasswordResetEmail(
  input: AuthEmailInput & Readonly<{ token: string }>,
  request?: Request,
) {
  const { key, from, origin } = authEmailConfiguration();
  const locale = requestLocale(request);
  const link = new URL("/account/reset-password", origin);
  link.searchParams.set("locale", locale);
  // Fragments are not sent to the server. The reset page removes this immediately.
  link.hash = new URLSearchParams({ token: input.token }).toString();

  await sendResendEmail({
    key,
    from,
    to: input.user.email,
    subject: t(locale, "lifecycle.emailSubject"),
    text: `${t(locale, "lifecycle.emailBody")}\n\n${link.toString()}\n\n${t(locale, "lifecycle.emailIgnore")}`,
    failureCode: "reset_email_delivery_failed",
  });
}

export async function sendAccountDeletionVerificationEmail(
  input: AuthEmailInput & Readonly<{ token: string }>,
) {
  // Match password recovery's anti-enumeration behavior: validate provider config
  // before returning, but schedule provider delivery after the response.
  authEmailConfiguration();
  after(() => deliverAccountDeletionVerificationEmail(input));
}

export async function deliverAccountDeletionVerificationEmail(
  input: AuthEmailInput & Readonly<{ token: string }>,
) {
  const { key, from, origin } = authEmailConfiguration();
  const link = new URL("/account-deletion", origin);
  // Fragments stay out of HTTP request logs. The browser removes the token from
  // the visible URL before it can be submitted to the confirmation endpoint.
  link.hash = new URLSearchParams({ token: input.token }).toString();

  await sendResendEmail({
    key,
    from,
    to: input.user.email,
    subject: "Confirm your CITYWALK account deletion",
    text: `A request was made to permanently delete your CITYWALK account.\n\nConfirm the request within 30 minutes:\n${link.toString()}\n\nIf you did not request this, you can ignore this email. Your account will not be deleted.`,
    failureCode: "account_deletion_email_delivery_failed",
  });
}

// Fails before anything is stored when the email provider is not configured.
export function assertStaffInvitationEmailConfigured() {
  authEmailConfiguration();
}

export async function sendStaffInvitationEmail(
  input: Readonly<{ email: string; token: string; role: string; expiresAt: Date }>,
) {
  authEmailConfiguration();
  after(() => deliverStaffInvitationEmail(input));
}

const INVITED_AS: Readonly<Record<string, string>> = {
  reviewer_publisher: "reviewer and publisher",
  partner_editor: "partner editor",
  partner_viewer: "partner viewer",
};

export async function deliverStaffInvitationEmail(
  input: Readonly<{ email: string; token: string; role: string; expiresAt: Date }>,
) {
  const { key, from, origin } = authEmailConfiguration();
  const area = input.role.startsWith("partner_") ? "partner" : "admin";
  const link = new URL(`/${area}/invite`, staffLinkOrigin(area, origin));
  // Fragment: the token never reaches request logs; the page posts it in a body.
  link.hash = new URLSearchParams({ token: input.token }).toString();
  const role = INVITED_AS[input.role] ?? "content editor";

  const place = area === "partner" ? "the CITYWALK partner page" : "the CITYWALK Control Center";
  const account = area === "partner"
    ? "This creates a separate account for your partner page; it does not use a traveler account."
    : "This creates a separate staff account.";

  await sendResendEmail({
    key,
    from,
    to: input.email,
    subject: `You're invited to ${place}`,
    text: `You have been invited to join ${place} as a ${role}.\n\nSet your name and password here before ${input.expiresAt.toUTCString()}:\n${link.toString()}\n\n${account} If you did not expect this invitation, you can ignore this email.`,
    failureCode: "staff_invitation_email_delivery_failed",
  });
}

export type CityRequestEmailInput = Readonly<{
  recipients: readonly string[];
  requesterName: string;
  requesterEmail: string;
  cityName: string;
  country: string;
  note: string;
}>;

// Fails before the request is accepted when the email provider is not configured.
export async function sendCityRequestEmail(input: CityRequestEmailInput) {
  authEmailConfiguration();
  after(() => deliverCityRequestEmail(input));
}

export async function deliverCityRequestEmail(input: CityRequestEmailInput) {
  const { key, from, origin } = authEmailConfiguration();
  const link = new URL("/admin/cities/new", staffLinkOrigin("admin", origin));
  const lines = [
    `${input.requesterName} (${input.requesterEmail}) asked for a new city workspace in the CITYWALK Control Center.`,
    "",
    `City: ${input.cityName}`,
    input.country ? `Country: ${input.country}` : null,
    input.note ? `\nNote:\n${input.note}` : null,
    "",
    `If you approve, create the city here and add the requester to its staff scope:\n${link.toString()}`,
  ].filter((line): line is string => line !== null);

  for (const to of input.recipients) {
    await sendResendEmail({
      key,
      from,
      to,
      subject: `City request: ${input.cityName}`,
      text: lines.join("\n"),
      failureCode: "city_request_email_delivery_failed",
    });
  }
}

export async function sendEmailVerificationEmail(
  input: VerificationEmailInput,
  request?: Request,
) {
  const { origin } = authEmailConfiguration();
  // Better Auth owns the signed token. Only its configured same-origin verification
  // endpoint may be sent; caller-controlled callback URLs stay inside that signed URL.
  trustedVerificationUrl(input.url, origin);
  after(() => deliverEmailVerificationEmail(input, request));
}

export async function deliverEmailVerificationEmail(
  input: VerificationEmailInput,
  request?: Request,
) {
  const { key, from, origin } = authEmailConfiguration();
  const locale = requestLocale(request);
  const link = trustedVerificationUrl(input.url, origin);

  await sendResendEmail({
    key,
    from,
    to: input.user.email,
    subject: t(locale, "lifecycle.verificationEmailSubject"),
    text: `${t(locale, "lifecycle.verificationEmailBody")}\n\n${link}\n\n${t(locale, "lifecycle.verificationEmailIgnore")}`,
    failureCode: "verification_email_delivery_failed",
  });
}
