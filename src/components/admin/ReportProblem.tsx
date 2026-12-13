"use client";

import { LifeBuoy } from "lucide-react";
import { useActionState, useId, useState } from "react";

import { reportProblemAction, type ReportState } from "@/app/admin/(protected)/support-actions";

/** "Report a problem" (#517): sends only the Admin path and the message. */
export function ReportProblem({ tone = "light" }: Readonly<{ tone?: "light" | "dark" }>) {
  const [state, action, pending] = useActionState<ReportState, FormData>(reportProblemAction, { status: "idle" });
  const [page, setPage] = useState("/admin");
  const messageId = useId();
  return (
    <details
      className="group relative"
      onToggle={(event) => { if ((event.currentTarget as HTMLDetailsElement).open) setPage(window.location.pathname + window.location.search); }}
    >
      <summary className={`inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden ${tone === "dark" ? "text-slate-200 hover:bg-white/10" : "text-text-secondary hover:bg-slate-100"}`}>
        <LifeBuoy aria-hidden="true" size={17} /> Report a problem
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border bg-white p-4 text-text-primary shadow-xl">
        {state.status === "sent" ? (
          <p className="text-sm" role="status">Thanks — the team has your report.</p>
        ) : (
          <form action={action}>
            <input name="page" type="hidden" value={page} />
            <label className="text-sm font-bold" htmlFor={messageId}>What went wrong?</label>
            <textarea className="mt-2 min-h-28 w-full rounded-xl border border-border p-3 text-sm" id={messageId} maxLength={2000} name="message" required />
            <p className="mt-1 text-xs text-text-secondary">We attach this page ({page.split("?")[0]}). Never paste passwords or codes.</p>
            {state.status === "error" ? <p className="mt-2 text-sm text-red-700" role="alert">{state.message}</p> : null}
            <button className="button-primary mt-3 min-h-11 w-full px-4" disabled={pending} type="submit">{pending ? "Sending…" : "Send report"}</button>
          </form>
        )}
      </div>
    </details>
  );
}
