"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { PortalField, portalInputClass } from "@/components/partner/PartnerPortalUi";

type State = "idle" | "uploading" | "checking";

async function post(url: string, body: unknown): Promise<Record<string, unknown>> {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const result = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (response.ok) return result;
  throw new Error(response.status === 400 && typeof result.error === "string" ? result.error : "The photo could not be uploaded. Try again.");
}

export function PartnerPhotoForm({ placeId }: Readonly<{ placeId?: number }>) {
  const router = useRouter();
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const busy = state !== "idle";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("photo");
    if (!(file instanceof File) || file.size === 0) return setError("Choose a photo.");
    setError(undefined);
    setDone(false);
    setState("uploading");
    try {
      const intent = await post("/api/partner/media/upload-intents", {
        originalFilename: file.name, mimeType: file.type, sizeBytes: file.size,
        creator: data.get("creator"), rightsDeclared: data.get("rightsDeclared") === "on",
      });
      const uploaded = await fetch(String(intent.uploadUrl), { method: "PUT", headers: { "content-type": file.type }, body: file });
      if (!uploaded.ok) throw new Error("The photo could not be uploaded. Try again.");
      setState("checking");
      await post(`/api/partner/media/${Number(intent.assetId)}/finalize`, placeId ? { placeId } : {});
      form.reset();
      setDone(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The photo could not be uploaded. Try again.");
    } finally {
      setState("idle");
    }
  }

  return <form className="mt-5 grid gap-4 border-t border-border pt-5" onSubmit={submit}>
    <div className="grid gap-4 sm:grid-cols-2">
      <PortalField hint="JPEG, PNG or WebP. Landscape, at least 1600×1200 works best." label="Photo">
        <input accept="image/jpeg,image/png,image/webp" className={portalInputClass} disabled={busy} name="photo" required type="file" />
      </PortalField>
      <PortalField hint="Shown to travelers as the photo credit." label="Photographer or rights holder">
        <input autoComplete="off" className={portalInputClass} disabled={busy} maxLength={200} name="creator" required />
      </PortalField>
    </div>
    <label className="flex items-start gap-3 text-sm">
      <input className="mt-1 size-4 shrink-0" disabled={busy} name="rightsDeclared" required type="checkbox" />
      I have the right to use this photo, and CITYWALK may show it to travelers with this credit.
    </label>
    {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p> : null}
    {done ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">Photo uploaded. It is waiting for review.</p> : null}
    <button aria-busy={busy} className="button-secondary min-h-11 justify-self-start px-5" disabled={busy} type="submit">
      {state === "uploading" ? "Uploading…" : state === "checking" ? "Checking…" : "Upload photo"}
    </button>
  </form>;
}
