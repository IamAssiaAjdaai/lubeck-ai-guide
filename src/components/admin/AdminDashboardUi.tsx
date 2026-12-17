import { ArrowRight, Building2, CheckCircle2, ImageOff, Languages, MessageSquarePlus, Plus, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { StatusBadge } from "@/components/admin/AdminContentUi";
import { relativeTime, type ActivityItem } from "@/lib/admin/activity/activity";
import type { AttentionItem, AttentionKind, CityOverview } from "@/lib/admin/dashboard/overview";

export function StatCard({ label, value, hint, tone = "default", href }: Readonly<{
  label: string; value: number | string; hint?: string; tone?: "default" | "warning"; href?: string;
}>) {
  const warning = tone === "warning";
  return (
    <div className={`rounded-2xl border p-5 ${warning ? "border-amber-200 bg-amber-50" : "border-border bg-white"}`}>
      <p className={`text-sm font-semibold ${warning ? "text-amber-900" : "text-text-secondary"}`}>{label}</p>
      <p className={`mt-1.5 text-3xl font-extrabold tracking-tight ${warning ? "text-amber-950" : ""}`}>{value}</p>
      {href && hint ? (
        <Link className="mt-1 inline-flex min-h-6 text-sm font-semibold text-amber-900 hover:underline" href={href}>{hint} →</Link>
      ) : hint ? <p className="mt-1 text-sm text-text-secondary">{hint}</p> : null}
    </div>
  );
}

const attentionStyle: Record<AttentionKind, { label: string; icon: LucideIcon; tag: string }> = {
  in_review: { label: "In review", icon: CheckCircle2, tag: "bg-amber-100 text-amber-900" },
  missing_image: { label: "Missing image", icon: ImageOff, tag: "bg-rose-50 text-rose-800" },
  missing_translation: { label: "Translation", icon: Languages, tag: "bg-blue-50 text-blue-800" },
};

export function AttentionList({ items, total }: Readonly<{ items: readonly AttentionItem[]; total: number }>) {
  return (
    <section aria-labelledby="attention-title" className="rounded-2xl border border-border bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 className="text-base font-bold" id="attention-title">Needs your attention</h2>
        {total > items.length ? <span className="text-sm text-text-secondary">{items.length} of {total}</span> : null}
      </div>
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
          <CheckCircle2 aria-hidden="true" className="text-emerald-600" size={28} />
          <p className="font-semibold">All caught up</p>
          <p className="text-sm text-text-secondary">Nothing is waiting for review, and every place has an image and its city’s languages.</p>
        </div>
      ) : (
        <ul>
          {items.map((item) => {
            const style = attentionStyle[item.kind];
            const Icon = style.icon;
            return (
              <li className="border-b border-border last:border-b-0" key={`${item.kind}-${item.entity}-${item.id}`}>
                <Link className="flex min-h-14 items-center gap-4 px-5 py-3 transition hover:bg-surface" href={item.href}>
                  <Icon aria-hidden="true" className="shrink-0 text-text-secondary" size={18} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{item.title}</span>
                    <span className="block truncate text-sm text-text-secondary">{item.detail} · {item.cityName}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${style.tag}`}>{style.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function CityCard({ city }: Readonly<{ city: CityOverview }>) {
  const share = city.publishedShare;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-white transition hover:shadow-lg hover:shadow-slate-200/70">
      <div className="relative flex h-36 items-end overflow-hidden bg-[linear-gradient(135deg,#0967C8,#082A5E)] p-5">
        {city.coverUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed Admin preview URL */}
            <img alt={`Cover image of ${city.name}`} className="absolute inset-0 size-full object-cover" loading="lazy" src={city.coverUrl} />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#082A5E]/90 via-[#082A5E]/30 to-transparent" />
          </>
        ) : (
          <Building2 aria-hidden="true" className="absolute right-5 top-5 text-white/25" size={56} />
        )}
        <h2 className="relative text-2xl font-extrabold text-white drop-shadow-sm">{city.name}</h2>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-text-secondary">City status</span>
          <StatusBadge status={city.publicationStatus} />
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[["places", city.placeCount], ["walks", city.tourCount], ["languages", city.languageCount]].map(([label, value]) => (
            <div className="rounded-xl bg-surface px-1 py-2.5" key={label}>
              <dd className="text-lg font-extrabold">{value}</dd>
              <dt className="text-xs text-text-secondary">{label}</dt>
            </div>
          ))}
        </dl>
        {share === null ? (
          <p className="text-sm text-text-secondary">No places yet. Add the first place to start.</p>
        ) : (
          <div>
            <div className="flex justify-between text-sm text-text-secondary">
              <span>Places published</span>
              <span className="font-bold text-text-primary">{city.publishedPlaceCount} of {city.placeCount}</span>
            </div>
            <div aria-hidden="true" className="mt-2 h-2 rounded-full bg-surface">
              <div className="h-2 rounded-full bg-primary" style={{ width: `${share}%` }} />
            </div>
          </div>
        )}
        <Link className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-[#06509C]" href={`/admin/cities/${city.id}`}>
          Open workspace <ArrowRight aria-hidden="true" size={16} />
          <span className="sr-only">for {city.name}</span>
        </Link>
      </div>
    </article>
  );
}

export function NewCityCard({ canCreate }: Readonly<{ canCreate: boolean }>) {
  const Icon = canCreate ? Plus : MessageSquarePlus;
  return (
    <Link className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center transition hover:border-primary/50 hover:bg-white" href={canCreate ? "/admin/cities/new" : "/admin/cities/request"}>
      <span className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-primary"><Icon aria-hidden="true" size={24} /></span>
      <span className="text-lg font-bold">{canCreate ? "Add a city" : "Request a new city"}</span>
      <span className="max-w-60 text-sm leading-6 text-text-secondary">
        {canCreate ? "Open a new CITYWALK city workspace." : "Super admins open new city workspaces. Tell them which city you want to work on."}
      </span>
    </Link>
  );
}

export function RecentActivity({ items, now }: Readonly<{ items: readonly ActivityItem[]; now: Date }>) {
  return (
    <section aria-labelledby="activity-title" className="rounded-2xl border border-border bg-white">
      <h2 className="border-b border-border px-5 py-4 text-base font-bold" id="activity-title">Recent activity</h2>
      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-text-secondary">No review or publishing activity yet.</p>
      ) : (
        <ol>
          {items.map((item) => (
            <li className="border-b border-border px-5 py-3 last:border-b-0" key={item.id}>
              <p className="text-sm leading-6">
                <span className="font-semibold">{item.actor}</span>{" "}
                <span className="text-text-secondary">{item.verb}</span>{" "}
                <Link className="font-semibold text-primary hover:underline" href={item.href}>{item.subject}</Link>
                {item.suffix ? <span className="text-text-secondary"> {item.suffix}</span> : null}
              </p>
              <p className="text-xs text-text-secondary">
                <time dateTime={item.createdAt.toISOString()}>{relativeTime(item.createdAt, now)}</time> · {item.cityName}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
