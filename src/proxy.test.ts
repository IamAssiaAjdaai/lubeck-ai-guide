// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "@/proxy";

const ORIGIN = "https://getcitywalk.com";

function run(pathname: string) {
  return proxy(new NextRequest(new URL(pathname, ORIGIN)));
}

// Next matchers wrap a path-to-regexp pattern; this single pattern is a plain
// regex group, so anchoring it reproduces the match decision.
const matcher = new RegExp(`^${config.matcher[0]}$`);

afterEach(() => vi.unstubAllEnvs());

describe("staff and partner addresses", () => {
  const open = (url: string) => proxy(new NextRequest(url, { headers: { host: new URL(url).host } }));

  it("serves them by Host header without letting them be indexed", () => {
    vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
    vi.stubEnv("CITYWALK_STAFF_HOSTS", "available");
    const served = open("https://admin.getcitywalk.com/admin/login");
    expect(served.headers.get("x-middleware-next")).toBe("1");
    expect(served.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(open("https://partner.getcitywalk.com/").headers.get("location")).toBe("https://partner.getcitywalk.com/partner");
    expect(open(`${ORIGIN}/admin`).headers.get("x-middleware-next")).toBe("1");
    expect(open(`${ORIGIN}/`).headers.get("x-robots-tag")).toBeNull();
  });

  it("hands the site's staff pages over once primary", () => {
    vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
    vi.stubEnv("CITYWALK_STAFF_HOSTS", "primary");
    const moved = open(`${ORIGIN}/admin/invite`);
    expect(moved.status).toBe(307);
    expect(moved.headers.get("location")).toBe("https://admin.getcitywalk.com/admin/invite");
    expect(open(`${ORIGIN}/privacy`).headers.get("x-middleware-next")).toBe("1");
  });
});

describe("mobile-only proxy", () => {
  it("passes kept pages through", () => {
    for (const pathname of ["/", "/en", "/museen-hotels", "/en/museums-hotels", "/privacy", "/en/account", "/account/reset-password", "/admin/places", "/open/lubeck/winter"]) {
      const response = run(pathname);
      expect(response.headers.get("location"), pathname).toBeNull();
      expect(response.headers.get("x-middleware-next"), pathname).toBe("1");
    }
  });

  it("redirects other pages to the homepage with 307", () => {
    for (const pathname of ["/explore", "/en/lubeck/holstentor?from=share", "/en/account/purchases", "/city/lubeck/christmas", "/en/travelers"]) {
      const response = run(pathname);
      expect(response.status, pathname).toBe(307);
      expect(response.headers.get("location"), pathname).toBe(`${ORIGIN}/en`);
    }
    for (const german of ["/de/lubeck/holstentor", "/reisende", "/reisende/"]) expect(run(german).headers.get("location"), german).toBe(`${ORIGIN}/`);
    expect(run("/denmark").headers.get("location")).toBe(`${ORIGIN}/en`);
  });

  it("sends the unreviewed German legal pages to the English ones", () => {
    for (const [german, english] of [["/datenschutz", "/privacy"], ["/agb", "/terms"], ["/impressum", "/imprint"], ["/hilfe/", "/support"]]) {
      const response = run(german);
      expect(response.status, german).toBe(307);
      expect(response.headers.get("location"), german).toBe(`${ORIGIN}${english}`);
    }
  });

  it("never runs for the mobile API, framework assets, app links or files", () => {
    for (const pathname of [
      "/api/guide",
      "/api/guide/eligibility",
      "/api/auth/callback/apple",
      "/api/content/cities",
      "/api/media/abc",
      "/_next/static/chunks/app.js",
      "/.well-known/apple-app-site-association",
      "/.well-known/assetlinks.json",
      "/robots.txt",
      "/sitemap.xml",
      "/manifest.webmanifest",
      "/icon.svg",
      "/apple-icon.png",
      "/images/home-lubeck.jpg",
    ]) {
      expect(matcher.test(pathname), pathname).toBe(false);
    }
  });

  it("runs for page paths", () => {
    for (const pathname of ["/", "/explore", "/en/lubeck", "/admin", "/open/lubeck/winter", "/api"]) {
      expect(matcher.test(pathname), pathname).toBe(true);
    }
  });
});
