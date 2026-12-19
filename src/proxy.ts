import { NextResponse, type NextRequest } from "next/server";

import { travelerPagePath } from "@/lib/homePages";
import { unreleasedLegalRedirect } from "@/lib/legalPages";
import { isPublicWebPath } from "@/lib/webSurface";

// CITYWALK is mobile-only: other web pages redirect to the traveler page,
// because the homepage speaks to museums and hotels (#491).
// 307 keeps the redirect uncached while the surface is being accepted.
export function proxy(request: NextRequest) {
  const englishLegalPage = unreleasedLegalRedirect(request.nextUrl.pathname);
  if (englishLegalPage) return NextResponse.redirect(new URL(englishLegalPage, request.url), 307);
  if (isPublicWebPath(request.nextUrl.pathname)) return NextResponse.next();
  return NextResponse.redirect(new URL(travelerPagePath(request.nextUrl.pathname), request.url), 307);
}

export const config = {
  // Never run for the mobile API, framework assets, app-link association files
  // or any path with a file extension (icons, robots.txt, sitemap.xml,
  // manifest, public/ assets).
  matcher: ["/((?!api/|_next/|\\.well-known/|.*\\.[A-Za-z0-9]+$).*)"],
};
