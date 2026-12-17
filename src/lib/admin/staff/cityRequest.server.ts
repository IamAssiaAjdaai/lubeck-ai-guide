import "server-only";

import { and, eq } from "drizzle-orm";

import { staffMemberships, user } from "@/db/authSchema";
import { getDb } from "@/db/client";
import type { AdminContext } from "@/lib/admin/authorization.server";
import { canCreateCity } from "@/lib/admin/permissions";
import { sendCityRequestEmail } from "@/lib/auth/lifecycle/email.server";

export type CityRequestErrorCode = "INVALID_INPUT" | "NOT_NEEDED" | "NO_RECIPIENT";

export class CityRequestError extends Error {
  constructor(readonly code: CityRequestErrorCode) {
    super(code);
    this.name = "CityRequestError";
  }
}

export type CityRequestInput = Readonly<{ cityName: string; country: string; note: string }>;

// Single-line text with control characters removed; null when invalid.
function singleLine(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return text.length >= min && text.length <= max ? text : null;
}

export function parseCityRequest(form: Readonly<Record<string, unknown>>): CityRequestInput {
  const cityName = singleLine(form.cityName, 2, 80);
  const country = singleLine(form.country ?? "", 0, 80);
  const rawNote = typeof form.note === "string" ? form.note : "";
  // Keep line breaks in the note; drop every other control character.
  const note = rawNote.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim();
  if (cityName === null || country === null || note.length > 1000) {
    throw new CityRequestError("INVALID_INPUT");
  }
  return { cityName, country, note };
}

/**
 * Emails every active super admin that `actor` asks for a new city workspace.
 * Staff who can create cities themselves do not need to ask.
 */
export async function requestCity(actor: AdminContext, input: CityRequestInput): Promise<void> {
  if (canCreateCity(actor.staff)) throw new CityRequestError("NOT_NEEDED");

  const rows = await getDb()
    .select({ email: user.email })
    .from(staffMemberships)
    .innerJoin(user, eq(user.id, staffMemberships.userId))
    .where(and(eq(staffMemberships.role, "super_admin"), eq(staffMemberships.active, true)));
  const recipients = [...new Set(rows.map(({ email }) => email))];
  if (recipients.length === 0) throw new CityRequestError("NO_RECIPIENT");

  await sendCityRequestEmail({
    recipients,
    requesterName: actor.user.name,
    requesterEmail: actor.user.email,
    ...input,
  });
}
