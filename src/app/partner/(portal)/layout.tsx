import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { withPartnerPageAccess } from "@/lib/admin/pageAuthorization.server";
import { requirePartner } from "@/lib/partners/access.server";

export const metadata: Metadata = { title: "Partner page | CITYWALK", robots: { index: false, follow: false } };

export default async function PartnerLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { partner, user } = await withPartnerPageAccess(requirePartner());
  return (
    <div className="console-ui min-h-screen bg-[#f6f7fb]">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link className="min-w-0" href="/partner">
            <span className="block text-xs font-bold tracking-[0.15em] text-primary uppercase">CITYWALK partner page</span>
            <span className="block truncate text-lg font-extrabold">{partner.name}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm break-all text-text-secondary">{user.email}</span>
            <AdminLogoutButton signInPath="/partner/login" />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
