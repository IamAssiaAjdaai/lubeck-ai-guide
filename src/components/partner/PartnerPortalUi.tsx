import type { ReactNode } from "react";

import { StatusBadge } from "@/components/admin/AdminContentUi";

export const portalInputClass = "min-h-11 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-normal outline-none focus:border-primary focus:ring-2 focus:ring-blue-100";

export function PortalField({ children, hint, label }: Readonly<{ children: ReactNode; hint?: string; label: string }>) {
  return <label className="grid content-start gap-2 text-sm font-semibold">{label}{children}{hint ? <span className="text-xs font-normal text-text-secondary">{hint}</span> : null}</label>;
}

export function PortalNotice({ error, saved, sent }: Readonly<{ error?: string; saved?: string; sent?: string }>) {
  if (!error && !saved && !sent) return null;
  return <p className={`mt-5 rounded-xl border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`} role={error ? "alert" : "status"}>
    {error ?? (sent ? "Sent to CITYWALK for review." : "Draft saved. Travelers do not see it yet.")}
  </p>;
}

/** The one place that says what happens next with a draft. */
export function ReviewState({ live, status }: Readonly<{ live: boolean; status: string }>) {
  const text = status === "in_review" || status === "approved"
    ? live
      ? "CITYWALK is checking your changes. Travelers keep seeing the last approved version until then."
      : "CITYWALK is checking this. Travelers do not see it yet."
    : status === "published"
      ? "Approved. Travelers see this version."
      : status === "archived"
        ? "CITYWALK has archived this. Travelers do not see it."
        : live
          ? "You have changes that are not sent yet. Travelers see the last approved version."
          : "Not sent yet. Only you and CITYWALK see this draft.";
  return <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm ${status === "in_review" ? "border-blue-200 bg-white" : "border-border bg-slate-50"}`}>
    <StatusBadge status={status === "approved" ? "in_review" : status} />
    <p>{text}</p>
  </div>;
}

export function PortalPhotos({ photos }: Readonly<{ photos: readonly Readonly<{ id: number; filename: string; status: string; own: boolean }>[] }>) {
  if (photos.length === 0) return <p className="mt-4 text-sm">No photos yet.</p>;
  return <ul className="mt-4 grid gap-4 sm:grid-cols-3">
    {photos.map((photo) => <li className="min-w-0 rounded-xl border border-border p-3" key={photo.id}>
      {photo.own && photo.status !== "uploading"
        // eslint-disable-next-line @next/next/no-img-element -- private, short-lived URL that must not be cached or resized
        ? <img alt="" className="mb-3 aspect-[4/3] w-full rounded-lg object-cover" loading="lazy" src={`/api/partner/media/${photo.id}/image`} />
        : null}
      <p className="truncate text-sm font-semibold" title={photo.filename}>{photo.filename}</p>
      <p className="mt-2">{photo.status === "uploading" ? <span className="text-xs text-text-secondary">Upload not finished</span> : <StatusBadge status={photo.status === "pending_review" ? "in_review" : photo.status} />}</p>
    </li>)}
  </ul>;
}
