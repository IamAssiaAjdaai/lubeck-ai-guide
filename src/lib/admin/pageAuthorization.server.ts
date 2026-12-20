import { redirect } from "next/navigation";

import { AdminAuthorizationError } from "@/lib/admin/authorization.server";

/**
 * Where an Admin page sends a staff member whose request the server refused.
 * Mirrors the redirects the protected layout and `[section]` page already use.
 */
export function adminAuthorizationRedirectPath(
  error: AdminAuthorizationError,
): string {
  if (error.status === 401) return "/admin/login";

  switch (error.reason) {
    case "membership":
      return "/admin/unauthorized";
    case "scope":
      return "/admin/unauthorized?reason=scope";
    default:
      return "/admin/unauthorized?reason=capability";
  }
}

/**
 * Awaits Admin page data and turns a server-side authorization refusal into
 * the login or "not allowed" page instead of a failed render (generic 500).
 * Any other failure is rethrown unchanged. Call it in the page's render path.
 *
 * Next.js `forbidden()`/`unauthorized()` would need the experimental
 * `authInterrupts` flag, so this keeps the existing redirect convention.
 */
export function withAdminPageAccess<T>(load: Promise<T>): Promise<T> {
  return withPageAccess(load, adminAuthorizationRedirectPath);
}

/**
 * The same for the partner portal. Its sign-in page also explains a session
 * without partner membership; a missing capability returns to the overview.
 */
export function withPartnerPageAccess<T>(load: Promise<T>): Promise<T> {
  return withPageAccess(load, (error) =>
    error.status === 401 || error.reason === "membership" ? "/partner/login" : "/partner");
}

async function withPageAccess<T>(
  load: Promise<T>,
  refusalPath: (error: AdminAuthorizationError) => string,
): Promise<T> {
  try {
    return await load;
  } catch (error) {
    if (error instanceof AdminAuthorizationError) redirect(refusalPath(error));
    throw error;
  }
}
