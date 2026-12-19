import { NextResponse, type NextRequest } from "next/server";

import { travelerPagePath } from "@/lib/homePages";
import { unreleasedLegalRedirect } from "@/lib/legalPages";
import { staffHostDecision } from "@/lib/staffHosts";
import { isPublicWebPath } from "@/lib/webSurface";

// CITYWALK is mobile-only: other web pages redirect to the homepage
// in the language of the link.
// 307 keeps the redirect uncached while the surface is being accepted.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const decision = staffHostDecision(request.headers.get("host") ?? request.nextUrl.host, pathname, search);
  if (decision.kind === "redirect") return NextResponse.redirect(decision.url, 307);
  if (decision.kind === "serve") return NextResponse.next({ headers: { "X-Robots-Tag": "noindex, nofollow" } });

  const englishLegalPage = unreleasedLegalRedirect(pathname);
  if (englishLegalPage) return NextResponse.redirect(new URL(englishLegalPage, request.url), 307);
  if (isPublicWebPath(pathname)) return NextResponse.next();
  return NextResponse.redirect(new URL(travelerPagePath(pathname), request.url), 307);
}

export const config = {
  // Never run for the mobile API, framework assets, app-link association files
  // or any path with a file extension (icons, robots.txt, sitemap.xml,
  // manifest, public/ assets).
  matcher: ["/((?!api/|_next/|\\.well-known/|.*\\.[A-Za-z0-9]+$).*)"],
};
