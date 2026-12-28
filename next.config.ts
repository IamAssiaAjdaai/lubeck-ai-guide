import type { NextConfig } from "next";

// Baseline browser protections for pages. API routes and the QR listening page
// set their own, stricter headers, so they are left out here.
const PAGE_SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // No includeSubDomains or preload: both are hard to take back.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/((?!api/|listen/).*)", headers: PAGE_SECURITY_HEADERS }];
  },
  allowedDevOrigins: ["192.168.1.14"],
  reactCompiler: process.env.NODE_ENV === "production",
  transpilePackages: ["@citywalk/i18n", "@citywalk/traveler-core"],
};

export default nextConfig;
