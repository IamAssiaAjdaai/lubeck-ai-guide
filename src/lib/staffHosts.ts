// Separate addresses for the staff console (admin.<site>) and the partner
// portal (partner.<site>). One Worker serves all three; the address decides
// which pages it shows. Authorization stays in the pages and APIs.
//
// The site is the canonical BETTER_AUTH_URL origin. The released app, emails,
// legal pages, app links and `/api` callers keep using it.
//
// CITYWALK_STAFF_HOSTS:
//   unset        both addresses are unknown; everything stays on the site
//   "available"  both addresses work, the site still serves /admin and /partner
//   "primary"    additionally the site sends /partner there and /admin to its
//                homepage: staff open the admin address directly
//
// Dependency-free: the proxy imports it.

export type StaffHosts = Readonly<{
  site: string;
  admin: string;
  partner: string;
  /** The site no longer serves /admin and /partner itself. */
  primary: boolean;
}>;

type Environment = Readonly<Record<string, string | undefined>>;

const IP_ADDRESS = /^(?:\[.*\]|\d{1,3}(?:\.\d{1,3}){3})$/;

export function getStaffHosts(environment: Environment = process.env): StaffHosts | null {
  const mode = environment.CITYWALK_STAFF_HOSTS?.trim();
  if (mode !== "available" && mode !== "primary") return null;
  let site: URL;
  try {
    site = new URL(environment.BETTER_AUTH_URL?.trim() ?? "");
  } catch {
    return null;
  }
  if ((site.protocol !== "https:" && site.protocol !== "http:") || IP_ADDRESS.test(site.hostname)) return null;
  return {
    site: site.origin,
    admin: `${site.protocol}//admin.${site.host}`,
    partner: `${site.protocol}//partner.${site.host}`,
    primary: mode === "primary",
  };
}

/** Where links in emails open the staff console or the partner portal. */
export function staffLinkOrigin(area: "admin" | "partner", site: string, environment: Environment = process.env): string {
  const hosts = getStaffHosts(environment);
  return hosts?.primary ? hosts[area] : site;
}

const inArea = (pathname: string, area: string) => pathname === area || pathname.startsWith(`${area}/`);

export type StaffHostDecision =
  | Readonly<{ kind: "site" }>
  | Readonly<{ kind: "serve" }>
  | Readonly<{ kind: "redirect"; url: string }>;

/**
 * Decides by address. Redirects only ever go to one of the three configured
 * origins; the Host header selects between them but is never echoed.
 */
export function staffHostDecision(
  host: string | null,
  pathname: string,
  search: string,
  hosts: StaffHosts | null = getStaffHosts(),
): StaffHostDecision {
  if (!hosts) return { kind: "site" };
  const requested = host?.trim().toLowerCase();
  const area = inArea(pathname, "/admin") ? "admin" : inArea(pathname, "/partner") ? "partner" : null;
  const current = requested === new URL(hosts.admin).host ? "admin"
    : requested === new URL(hosts.partner).host ? "partner"
      : null;
  // Setting pathname on a fixed origin cannot change its host ("//evil" stays a path).
  const redirect = (origin: string, path = pathname): StaffHostDecision => {
    const url = new URL(origin);
    url.pathname = path;
    url.search = search;
    return { kind: "redirect", url: url.toString() };
  };

  if (!current) {
    if (!area || !hosts.primary) return { kind: "site" };
    // Invitations already sent link to the site; their token is in the fragment.
    if (area === "admin" && pathname !== "/admin/invite") return { kind: "redirect", url: `${hosts.site}/` };
    return redirect(hosts[area]);
  }
  if (area === current) return { kind: "serve" };
  if (pathname === "/") return redirect(hosts[current], `/${current}`);
  return redirect(area ? hosts[area] : hosts.site);
}
