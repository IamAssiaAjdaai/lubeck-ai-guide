// @vitest-environment node
import { readdirSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { locales } from "@/lib/i18n";
import { LOCALE_SEGMENT_PATTERN, isPublicWebPath } from "@/lib/webSurface";

const KEEP = [
  "/",
  "/en",
  "/museen-hotels",
  "/en/museums-hotels",
  "/privacy",
  "/terms",
  "/imprint",
  "/support",
  "/datenschutz",
  "/agb",
  "/impressum",
  "/hilfe",
  "/account-deletion",
  "/account/reset-password",
  "/en/account",
  "/de/account",
  "/ar/account",
  "/admin",
  "/admin/login",
  "/admin/unauthorized",
  "/admin/places",
  "/admin/places/42",
  "/admin/marketing/campaigns/new",
  "/admin/preview/places/7",
  "/open/lubeck/winter-walk",
  "/blog",
  "/en/blog",
  "/blog/eine-woche-in-luebeck",
  "/en/blog/one-day-in-lubeck",
];

const REDIRECT = [
  "/de",
  "/de/travelers",
  "/reisende",
  "/en/travelers",
  "/en/museen-hotels",
  "/en/museums-hotels/lubeck",
  "/explore",
  "/en/lubeck",
  "/en/lubeck/holstentor",
  "/en/lubeck/complete",
  "/en/walks",
  "/en/hamburg",
  "/de/lubeck/holstentor",
  "/en/pass/lubeck",
  "/en/account/purchases",
  "/city/lubeck/christmas",
  "/landing-preview",
  "/landing-next-preview",
  "/account",
  "/account/settings",
  "/open",
  "/open/lubeck",
  "/open/Lubeck/walk",
  "/open/lubeck/walk/extra",
  "/en/account/extra",
  "/EN/account",
  "/admins",
  "/privacy/extra",
  "/datenschutz/extra",
  "/support%2F..%2Fexplore",
  "/unknown",
  "/de/blog",
  "/blog/a/b",
  "/en/blog/Bad_Slug",
  "/fr/blog",
];

describe("mobile-only web surface", () => {
  it.each(KEEP)("keeps %s public", (pathname) => {
    expect(isPublicWebPath(pathname)).toBe(true);
  });

  it.each(REDIRECT)("redirects %s", (pathname) => {
    expect(isPublicWebPath(pathname)).toBe(false);
  });

  it("treats a trailing slash like the bare path", () => {
    expect(isPublicWebPath("/privacy/")).toBe(true);
    expect(isPublicWebPath("/en/account/")).toBe(true);
    expect(isPublicWebPath("/explore/")).toBe(false);
  });

  it("accepts every supported locale for web account management", () => {
    for (const locale of locales) {
      expect(LOCALE_SEGMENT_PATTERN.test(locale), locale).toBe(true);
      expect(isPublicWebPath(`/${locale}/account`), locale).toBe(true);
    }
  });
});

// Every page route in src/app must be classified here, so a new traveler page
// cannot become public without an explicit decision.
const PAGE_CLASSIFICATION: Readonly<Record<string, { sample: string; public: boolean }>> = {
  "/": { sample: "/", public: true },
  "/en": { sample: "/en", public: true },
  "/museen-hotels": { sample: "/museen-hotels", public: true },
  "/en/museums-hotels": { sample: "/en/museums-hotels", public: true },
  "/privacy": { sample: "/privacy", public: true },
  "/terms": { sample: "/terms", public: true },
  "/imprint": { sample: "/imprint", public: true },
  "/support": { sample: "/support", public: true },
  "/datenschutz": { sample: "/datenschutz", public: true },
  "/agb": { sample: "/agb", public: true },
  "/impressum": { sample: "/impressum", public: true },
  "/hilfe": { sample: "/hilfe", public: true },
  "/account-deletion": { sample: "/account-deletion", public: true },
  // Partner portal (#488): reachable, every page checks the partner membership.
  "/partner": { sample: "/partner", public: true },
  // Partner sign-in and invitation: reachable without a session, like /admin/login.
  "/partner/login": { sample: "/partner/login", public: true },
  "/partner/invite": { sample: "/partner/invite", public: true },
  "/partner/report": { sample: "/partner/report", public: true },
  "/partner/places/new": { sample: "/partner/places/new", public: true },
  "/partner/places/[id]": { sample: "/partner/places/42", public: true },
  // Signed draft preview (#516): reachable, the page verifies the token itself.
  "/preview/[token]": { sample: "/preview/eyJ2IjoxfQ.c2lnbmF0dXJl", public: true },
  "/account/reset-password": { sample: "/account/reset-password", public: true },
  "/[locale]/account": { sample: "/en/account", public: true },
  "/open/[citySlug]/[marketingSlug]": { sample: "/open/lubeck/winter", public: true },
  "/blog": { sample: "/blog", public: true },
  "/blog/[slug]": { sample: "/blog/eine-woche", public: true },
  "/en/blog": { sample: "/en/blog", public: true },
  "/en/blog/[slug]": { sample: "/en/blog/one-day", public: true },
  "/[locale]/account/purchases": { sample: "/en/account/purchases", public: false },
  "/[locale]/[citySlug]": { sample: "/en/hamburg", public: false },
  "/[locale]/[citySlug]/[placeSlug]": { sample: "/en/hamburg/rathaus", public: false },
  "/[locale]/lubeck": { sample: "/en/lubeck", public: false },
  "/[locale]/lubeck/[slug]": { sample: "/en/lubeck/holstentor", public: false },
  "/[locale]/lubeck/complete": { sample: "/en/lubeck/complete", public: false },
  "/[locale]/pass/[citySlug]": { sample: "/en/pass/lubeck", public: false },
  "/[locale]/walks": { sample: "/en/walks", public: false },
  "/city/[citySlug]/[marketingSlug]": { sample: "/city/lubeck/christmas", public: false },
  "/explore": { sample: "/explore", public: false },
  "/landing-preview": { sample: "/landing-preview", public: false },
  "/landing-next-preview": { sample: "/landing-next-preview", public: false },
};

function listPageRoutes(directory: string, route = ""): string[] {
  const routes: string[] = [];
  for (const entry of readdirSync(directory)) {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "api" && route === "") continue;
      const segment = entry.startsWith("(") && entry.endsWith(")") ? "" : `/${entry}`;
      routes.push(...listPageRoutes(full, `${route}${segment}`));
    } else if (/^page\.(tsx|ts|jsx|js|mdx)$/.test(entry)) {
      routes.push(route || "/");
    }
  }
  return routes;
}

describe("page route classification", () => {
  const appDirectory = path.resolve(import.meta.dirname, "../app");
  const pageRoutes = listPageRoutes(appDirectory);

  it("classifies every page route", () => {
    const unclassified = pageRoutes.filter(
      (route) => route !== "/admin" && !route.startsWith("/admin/") && !(route in PAGE_CLASSIFICATION),
    );
    expect(unclassified).toEqual([]);
  });

  it("keeps every staff CMS page public to its own authorization", () => {
    const adminRoutes = pageRoutes.filter((route) => route === "/admin" || route.startsWith("/admin/"));
    expect(adminRoutes.length).toBeGreaterThan(0);
    for (const route of adminRoutes) {
      const sample = route.replace(/\[[^\]]+\]/g, "1");
      expect(isPublicWebPath(sample), route).toBe(true);
    }
  });

  it.each(Object.entries(PAGE_CLASSIFICATION))("%s matches its classification", (route, { sample, public: isPublic }) => {
    expect(pageRoutes).toContain(route);
    expect(isPublicWebPath(sample)).toBe(isPublic);
  });
});

describe("listening page path (#493)", () => {
  it("is public for one stop only", () => {
    expect(isPublicWebPath("/listen/lubeck/holstentor")).toBe(true);
    for (const path of ["/listen", "/listen/lubeck", "/listen/lubeck/a/b", "/listen/lubeck/A"]) {
      expect(isPublicWebPath(path), path).toBe(false);
    }
  });
});

describe("draft preview path (#516)", () => {
  it.each(["/preview", "/preview/", "/preview/no-dot", "/preview/a.b/c", "/preview/a.b.c"])("redirects %s", (path) => {
    expect(isPublicWebPath(path)).toBe(false);
  });
});
