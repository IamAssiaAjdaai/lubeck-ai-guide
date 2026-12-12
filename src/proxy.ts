import { NextResponse, type NextRequest } from "next/server";

import { isPublicWebPath } from "@/lib/webSurface";

// CITYWALK is mobile-only: traveler web pages redirect to the landing page.
// 307 keeps the redirect uncached while the surface is being accepted.
export function proxy(request: NextRequest) {
  if (isPublicWebPath(request.nextUrl.pathname)) return NextResponse.next();
  return NextResponse.redirect(new URL("/", request.url), 307);
}

export const config = {
  // Never run for the mobile API, framework assets, app-link association files
  // or any path with a file extension (icons, robots.txt, sitemap.xml,
  // manifest, public/ assets).
  matcher: ["/((?!api/|_next/|\\.well-known/|.*\\.[A-Za-z0-9]+$).*)"],
};
