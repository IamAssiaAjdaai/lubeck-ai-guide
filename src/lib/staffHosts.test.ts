import { describe, expect, it } from "vitest";

import { getStaffHosts, staffHostDecision, staffLinkOrigin } from "@/lib/staffHosts";

const env = (mode?: string, site = "https://getcitywalk.com") => ({ BETTER_AUTH_URL: site, CITYWALK_STAFF_HOSTS: mode });
const decide = (mode: string | undefined, url: string) => {
  const { host, pathname, search } = new URL(url);
  const decision = staffHostDecision(host, pathname, search, getStaffHosts(env(mode)));
  return decision.kind === "redirect" ? decision.url : decision.kind;
};

describe("staff host configuration", () => {
  it("derives both addresses from the canonical site", () => {
    expect(getStaffHosts(env("available"))).toEqual({
      site: "https://getcitywalk.com",
      admin: "https://admin.getcitywalk.com",
      partner: "https://partner.getcitywalk.com",
      primary: false,
    });
    expect(getStaffHosts(env("primary", "http://localhost:3000"))).toMatchObject({ admin: "http://admin.localhost:3000", primary: true });
  });

  it.each([
    [undefined, "https://getcitywalk.com"],
    ["", "https://getcitywalk.com"],
    ["on", "https://getcitywalk.com"],
    ["available", ""],
    ["available", "not a url"],
    ["available", "ftp://getcitywalk.com"],
    ["available", "http://127.0.0.1:3000"],
    ["available", "http://[::1]:3000"],
  ])("stays off for mode %s and site %s", (mode, site) => {
    expect(getStaffHosts(env(mode, site))).toBeNull();
  });

  it("links emails to the new addresses only once they are primary", () => {
    const site = "https://getcitywalk.com";
    expect(staffLinkOrigin("admin", site, env())).toBe(site);
    expect(staffLinkOrigin("partner", site, env("available"))).toBe(site);
    expect(staffLinkOrigin("partner", site, env("primary"))).toBe("https://partner.getcitywalk.com");
  });
});

describe("staff host routing", () => {
  it("changes nothing while it is off", () => {
    for (const url of ["https://getcitywalk.com/admin", "https://admin.getcitywalk.com/", "https://partner.getcitywalk.com/partner"]) {
      expect(decide(undefined, url)).toBe("site");
    }
  });

  it.each(["available", "primary"])("serves each area on its own address (%s)", (mode) => {
    expect(decide(mode, "https://admin.getcitywalk.com/admin/places/4")).toBe("serve");
    expect(decide(mode, "https://partner.getcitywalk.com/partner/login")).toBe("serve");
    expect(decide(mode, "https://admin.getcitywalk.com/")).toBe("https://admin.getcitywalk.com/admin");
    expect(decide(mode, "https://partner.getcitywalk.com/")).toBe("https://partner.getcitywalk.com/partner");
    expect(decide(mode, "https://partner.getcitywalk.com/admin/staff")).toBe("https://admin.getcitywalk.com/admin/staff");
    expect(decide(mode, "https://admin.getcitywalk.com/partner")).toBe("https://partner.getcitywalk.com/partner");
    expect(decide(mode, "https://admin.getcitywalk.com/privacy?a=1")).toBe("https://getcitywalk.com/privacy?a=1");
  });

  it("moves the site's staff pages only when the addresses are primary", () => {
    expect(decide("available", "https://getcitywalk.com/admin/login")).toBe("site");
    expect(decide("available", "https://getcitywalk.com/partner")).toBe("site");
    expect(decide("primary", "https://getcitywalk.com/admin/places?city=lubeck")).toBe("https://getcitywalk.com/");
    expect(decide("primary", "https://getcitywalk.com/admin")).toBe("https://getcitywalk.com/");
    expect(decide("primary", "https://getcitywalk.com/admin/invite")).toBe("https://admin.getcitywalk.com/admin/invite");
    expect(decide("primary", "https://getcitywalk.com/partner")).toBe("https://partner.getcitywalk.com/partner");
  });

  it("keeps the traveler site, legal pages and app links on the site", () => {
    for (const path of ["/", "/en", "/museen-hotels", "/privacy", "/open/lubeck/winter", "/listen/lubeck/holstentor", "/partnership", "/administration"]) {
      expect(decide("primary", `https://getcitywalk.com${path}`), path).toBe("site");
    }
  });

  it("treats an unknown Host as the site and never redirects to it", () => {
    for (const host of ["evil.example", "admin.getcitywalk.com.evil.example", "admin.evil.example", "", null]) {
      expect(staffHostDecision(host, "/privacy", "", getStaffHosts(env("primary")))).toEqual({ kind: "site" });
    }
    expect(staffHostDecision("admin.getcitywalk.com", "//evil.example/x", "", getStaffHosts(env("primary"))))
      .toEqual({ kind: "redirect", url: "https://getcitywalk.com//evil.example/x" });
  });
});
