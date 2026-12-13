import { CheckCircle2, CircleAlert, CircleDashed } from "lucide-react";

import type { Checklist } from "@/lib/admin/content/checklist";

/** Mirrors the server rule that blocks "Submit for review"; the server stays authoritative. */
export function PublishChecklist({ checklist, entity }: Readonly<{ checklist: Checklist; entity: "place" | "walk" }>) {
  const ready = checklist.blocking.length === 0;
  return (
    <section aria-labelledby="publish-checklist-title" className="mt-5 rounded-2xl border border-border bg-surface/50 p-4 sm:p-5" id="publish-checklist">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold" id="publish-checklist-title">Publishing checklist</h3>
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-100 text-amber-900"}`}>
          {ready ? "Ready for review" : `${checklist.blocking.length} to fix before review`}
        </span>
      </div>
      <p className="mt-2 text-sm text-text-secondary">
        {ready ? `This ${entity} meets the requirements to be submitted for review.` : `Fix the required items below before submitting this ${entity} for review.`}
      </p>
      <ul className="mt-4 flex flex-col gap-2">
        {checklist.items.map((item) => {
          const Icon = item.ok ? CheckCircle2 : item.required ? CircleAlert : CircleDashed;
          return (
            <li className="flex items-start gap-3 rounded-xl border border-border bg-white px-4 py-3" key={item.id}>
              <Icon aria-hidden="true" className={`mt-0.5 shrink-0 ${item.ok ? "text-emerald-600" : item.required ? "text-amber-600" : "text-text-secondary"}`} size={18} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">
                  {item.label}
                  <span className="sr-only">{item.ok ? " — done" : item.required ? " — required, not done" : " — recommended, not done"}</span>
                  {!item.required ? <span className="ml-2 text-xs font-normal text-text-secondary">Recommended</span> : null}
                </p>
                {!item.ok && item.detail ? <p className="mt-0.5 text-text-secondary">{item.detail}</p> : null}
              </div>
              {!item.ok ? <a className="shrink-0 text-sm font-semibold text-primary hover:underline" href={item.anchor}>Fix{" "}<span className="sr-only">{item.label}</span></a> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
