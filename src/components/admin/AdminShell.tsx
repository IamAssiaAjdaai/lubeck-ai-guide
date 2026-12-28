import { MapPin, Menu } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { AdminNavLinks, type NavGroup } from "@/components/admin/AdminNavLinks";
import { AdminSearchForm } from "@/components/admin/AdminSearchForm";
import { ReportProblem } from "@/components/admin/ReportProblem";
import { getVisibleAdminSections } from "@/lib/admin/navigation";
import type { AdminContext } from "@/lib/admin/authorization.server";

const WORKSPACE = ["dashboard", "cities", "partners", "publishing"];
const ADMINISTRATION = ["staff", "commerce"];

export function formatRole(role: string): string {
  return role
    .split("_")
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join(" ");
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase() || "?";
}

function Brand() {
  return (
    <Link className="flex items-center gap-3 rounded-xl px-2 py-1" href="/admin">
      <span className="grid size-10 place-items-center rounded-xl bg-primary text-white shadow-lg shadow-primary/30">
        <MapPin aria-hidden="true" size={20} />
      </span>
      <span>
        <span className="block text-sm font-extrabold tracking-[0.14em] text-white">CITYWALK</span>
        <span className="block text-xs text-slate-400">Control Center</span>
      </span>
    </Link>
  );
}

function Account({ context }: Readonly<{ context: AdminContext }>) {
  return (
    <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
      <div className="flex items-center gap-3 px-2">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-bold text-white">
          {initials(context.user.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{context.user.name}</p>
          <p className="truncate text-xs text-slate-400">{formatRole(context.staff.role)}</p>
        </div>
      </div>
      <AdminLogoutButton tone="dark" />
    </div>
  );
}

export function AdminShell({
  children,
  context,
  reviewCount = null,
}: Readonly<{ children: ReactNode; context: AdminContext; reviewCount?: number | null }>) {
  const sections = getVisibleAdminSections(context.staff);
  const groups: NavGroup[] = [
    { label: "Workspace", sections: sections.filter(({ id }) => WORKSPACE.includes(id)) },
    { label: "Administration", sections: sections.filter(({ id }) => ADMINISTRATION.includes(id)) },
  ].filter(({ sections: items }) => items.length > 0);

  return (
    <div className="console-ui min-h-screen bg-surface text-text-primary lg:flex">
      {/* Phone and tablet: compact bar with a native disclosure menu (works without JavaScript). */}
      <details className="group sticky top-0 z-30 bg-[#082A5E] lg:hidden">
        <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 px-4 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-white"><MapPin aria-hidden="true" size={18} /></span>
            <span className="text-sm font-extrabold tracking-[0.14em] text-white">CITYWALK</span>
          </span>
          <span className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-200">
            <Menu aria-hidden="true" size={20} /> Menu
            {reviewCount ? <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-amber-950">{reviewCount > 99 ? "99+" : reviewCount}<span className="sr-only"> waiting for review</span></span> : null}
          </span>
        </summary>
        <div className="flex flex-col gap-4 border-t border-white/10 px-3 pb-4 pt-4">
          <AdminSearchForm id="admin-search-mobile" tone="dark" />
          <AdminNavLinks groups={groups} reviewCount={reviewCount} />
          <div className="flex flex-wrap gap-1"><Link className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-slate-200 hover:bg-white/10" href="/admin/support">Help</Link><ReportProblem tone="dark" /></div>
          <Account context={context} />
        </div>
      </details>

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-7 overflow-y-auto bg-[#082A5E] px-4 py-6 lg:flex">
        <Brand />
        <AdminNavLinks groups={groups} reviewCount={reviewCount} />
        <div className="mt-auto"><Account context={context} /></div>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="sticky top-0 z-20 hidden border-b border-border bg-white/90 backdrop-blur lg:block">
          <div className="mx-auto flex w-full max-w-6xl items-center px-10 py-3">
            <div className="w-full max-w-md"><AdminSearchForm id="admin-search" /></div>
            <div className="ml-auto flex items-center gap-1">
              <Link className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-text-secondary hover:bg-slate-100" href="/admin/support">Help</Link>
              <ReportProblem />
            </div>
          </div>
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
