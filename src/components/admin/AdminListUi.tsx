import { Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/admin/AdminContentUi";
import { relativeTime } from "@/lib/admin/activity/activity";
import { statusTone, type StatusTone } from "@/lib/admin/listing";

const STRIP: Record<StatusTone, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-400",
  danger: "bg-rose-500",
  neutral: "bg-slate-300",
};

export type ListRow = Readonly<{
  key: string | number;
  href: string;
  title: string;
  subtitle?: string;
  status: string;
  /** Extra columns, in the same order as `columns` on the list. */
  cells: readonly ReactNode[];
  updatedAt: Date;
  actions: ReactNode;
}>;

/** GET filter bar: works without JavaScript; keeps the city workspace via a hidden field. */
export function ListToolbar({ active, children, city, clearHref, query, searchLabel }: Readonly<{
  active: boolean; children?: ReactNode; city?: string; clearHref: string; query?: string; searchLabel: string;
}>) {
  return (
    <form className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-white p-3" method="get">
      {city ? <input name="city" type="hidden" value={city} /> : null}
      <label className="flex min-h-11 min-w-0 flex-[1_1_16rem] items-center gap-2 rounded-xl border border-border px-3 focus-within:ring-2 focus-within:ring-primary/40">
        <Search aria-hidden="true" className="shrink-0 text-text-secondary" size={16} />
        <span className="sr-only">{searchLabel}</span>
        <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" defaultValue={query} name="q" placeholder={searchLabel} type="search" />
      </label>
      {children}
      <button className="button-secondary min-h-11 px-4" type="submit">Apply</button>
      {active ? <Link className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-text-secondary hover:text-text-primary" href={clearHref}>Clear</Link> : null}
    </form>
  );
}

export function FilterSelect({ label, name, value, options }: Readonly<{
  label: string; name: string; value?: string; options: readonly (readonly [string, string])[];
}>) {
  return (
    <select aria-label={label} className="min-h-11 rounded-xl border border-border bg-white px-3 text-sm" defaultValue={value ?? ""} name={name}>
      {options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
    </select>
  );
}

export function ResultCount({ shown, total, noun }: Readonly<{ shown: number; total: number; noun: string }>) {
  return <p aria-live="polite" className="mt-4 text-sm text-text-secondary">{shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`}</p>;
}

/** Table from `sm` up, cards below: no horizontal scroll on phones. Status = strip + text badge. */
export function ContentList({ caption, columns, rows, now }: Readonly<{
  caption: string; columns: readonly string[]; rows: readonly ListRow[]; now: Date;
}>) {
  return (
    <>
      <div className="mt-3 hidden overflow-x-auto rounded-2xl border border-border bg-white sm:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-border bg-surface text-xs font-bold uppercase tracking-wide text-text-secondary">
            <tr>
              <th className="py-3 pl-5 pr-3" scope="col">Name</th>
              {columns.map((column) => <th className="px-3 py-3" key={column} scope="col">{column}</th>)}
              <th className="px-3 py-3" scope="col">Updated</th>
              <th className="px-3 py-3" scope="col">Status</th>
              <th className="py-3 pl-3 pr-5 text-right" scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr className="border-b border-border last:border-b-0 hover:bg-surface/60" key={row.key}>
                <th className="relative py-3 pl-5 pr-3 font-normal" scope="row">
                  <span aria-hidden="true" className={`absolute inset-y-2 left-0 w-1 rounded-r ${STRIP[statusTone(row.status)]}`} />
                  <Link className="font-semibold text-text-primary hover:text-primary hover:underline" href={row.href}>{row.title}</Link>
                  {row.subtitle && row.subtitle !== row.title ? <span className="block text-xs text-text-secondary">{row.subtitle}</span> : null}
                </th>
                {row.cells.map((cell, index) => <td className="px-3 py-3 text-text-secondary" key={columns[index]}>{cell}</td>)}
                <td className="whitespace-nowrap px-3 py-3 text-text-secondary"><time dateTime={row.updatedAt.toISOString()}>{relativeTime(row.updatedAt, now)}</time></td>
                <td className="px-3 py-3"><StatusBadge status={row.status} /></td>
                <td className="py-3 pl-3 pr-5"><div className="flex flex-wrap items-center justify-end gap-1">{row.actions}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mt-3 flex flex-col gap-3 sm:hidden">
        {rows.map((row) => (
          <li className="relative overflow-hidden rounded-2xl border border-border bg-white p-4 pl-5" key={row.key}>
            <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${STRIP[statusTone(row.status)]}`} />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link className="block truncate font-semibold hover:text-primary" href={row.href}>{row.title}</Link>
                {row.subtitle && row.subtitle !== row.title ? <span className="block text-xs text-text-secondary">{row.subtitle}</span> : null}
              </div>
              <StatusBadge status={row.status} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {columns.map((column, index) => (
                <div className="flex min-w-0 gap-1" key={column}><dt className="text-text-secondary">{column}:</dt><dd className="truncate font-medium">{row.cells[index]}</dd></div>
              ))}
              <div className="flex gap-1"><dt className="text-text-secondary">Updated:</dt><dd className="font-medium"><time dateTime={row.updatedAt.toISOString()}>{relativeTime(row.updatedAt, now)}</time></dd></div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">{row.actions}</div>
          </li>
        ))}
      </ul>
    </>
  );
}

export const rowActionClass = "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-primary hover:bg-blue-50 sm:min-h-9";
