// CITYWALK is mobile-only. The public website exposes only the landing pages,
// legal and support pages, account management that the app stores require to
// be public, the staff CMS and the app-link fallback. Every other page path is
// redirected to the homepage by `src/proxy.ts`. `/api/*`, framework assets
// and `/.well-known/*` never reach this check (see the proxy matcher).
//
// This module stays dependency-free so the proxy bundle does not pull in
// translations. `webSurface.test.ts` checks the locale pattern against the
// real locale list.

const EXACT_PUBLIC_PATHS: ReadonlySet<string> = new Set([
  "/",
  // English homepage and the page for museums and hotels in both languages.
  "/en",
  "/museen-hotels",
  "/en/museums-hotels",
  "/privacy",
  "/terms",
  "/imprint",
  "/support",
  // German versions of the four pages above (#494).
  "/datenschutz",
  "/agb",
  "/impressum",
  "/hilfe",
  "/account-deletion",
  "/account/reset-password",
  // Blog index and feed (#645): German at the root, English under /en.
  "/blog",
  "/en/blog",
  "/admin",
  "/partner",
  "/partner/report",
  "/partner/login",
  "/partner/invite",
]);

const LOCALE_SEGMENT = "[a-z]{2,3}(?:-[A-Za-z]{2,4})?";
const SLUG_SEGMENT = "[a-z0-9]+(?:-[a-z0-9]+)*";

const PUBLIC_PATH_PATTERNS: readonly RegExp[] = [
  // Blog posts (#645); only published posts exist, anything else is a 404.
  new RegExp(`^(?:/en)?/blog/${SLUG_SEGMENT}$`),
  // Web account management (sign-in/out, settings). Purchases stay mobile-only.
  new RegExp(`^/${LOCALE_SEGMENT}/account$`),
  // Staff CMS; authorization is enforced by the admin layout and APIs.
  /^\/admin\/.+$/,
  // Partner portal (#488); every page checks the signed-in partner membership.
  /^\/partner\/places\/(?:new|\d+)$/,
  // Signed, expiring phone previews of drafts (#516); the token is verified by the page.
  /^\/preview\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/,
  // QR listening page for partner stops (#493); published content only.
  new RegExp(`^/listen/${SLUG_SEGMENT}/${SLUG_SEGMENT}$`),
  // App-link fallback (Android pathPrefix "/open/", iOS applinks).
  new RegExp(`^/open/${SLUG_SEGMENT}/${SLUG_SEGMENT}$`),
];

export const LOCALE_SEGMENT_PATTERN = new RegExp(`^${LOCALE_SEGMENT}$`);

export function normalizeWebPath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.replace(/\/+$/, "") || "/";
  return pathname;
}

export function isPublicWebPath(pathname: string): boolean {
  const path = normalizeWebPath(pathname);
  if (EXACT_PUBLIC_PATHS.has(path)) return true;
  return PUBLIC_PATH_PATTERNS.some((pattern) => pattern.test(path));
}
