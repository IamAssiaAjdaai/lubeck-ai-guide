"use client";

import {
  BadgeCheck, BookOpen, Building2, CreditCard, Handshake, Images, Languages, LayoutDashboard,
  MapPin, Megaphone, Route, Users, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import type { AdminSection } from "@/lib/admin/navigation";

const sectionIcons: Record<AdminSection["icon"], LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  "credit-card": CreditCard,
  "building-2": Building2,
  "map-pin": MapPin,
  route: Route,
  handshake: Handshake,
  images: Images,
  "book-open": BookOpen,
  languages: Languages,
  megaphone: Megaphone,
  "badge-check": BadgeCheck,
  users: Users,
};

export type NavGroup = Readonly<{ label: string; sections: readonly AdminSection[] }>;

export function isActiveSection(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNavLinks({ groups, reviewCount }: Readonly<{ groups: readonly NavGroup[]; reviewCount: number | null }>) {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label="Admin sections" className="flex flex-col gap-1">
      {groups.map((group, index) => (
        <div className="flex flex-col gap-1" key={group.label}>
          <p className={`px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400 ${index === 0 ? "" : "pt-5"}`}>{group.label}</p>
          {group.sections.map((section) => {
            const Icon = sectionIcons[section.icon];
            const active = isActiveSection(pathname, section.href);
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition ${active ? "bg-white/12 font-semibold text-white" : "font-medium text-slate-300 hover:bg-white/8 hover:text-white"}`}
                href={section.href}
                key={section.id}
              >
                <Icon aria-hidden="true" size={18} />
                {section.label}
                {section.id === "publishing" && reviewCount ? (
                  <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-amber-950">
                    {reviewCount > 99 ? "99+" : reviewCount}
                    <span className="sr-only"> waiting for review</span>
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
