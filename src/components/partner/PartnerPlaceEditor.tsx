"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { checklist, PlaceCardPreview, PlacePagePreview, readPreviewValues, type PlacePreviewValues } from "@/components/place/PlacePreviews";

export { checklist };

type FormAction = (formData: FormData) => Promise<void>;

export function PartnerPlaceEditor({ action, children, initial, partnerName, photoUrl, saveAndSendAction }: Readonly<{
  action: FormAction;
  children: ReactNode;
  initial: PlacePreviewValues;
  partnerName: string;
  photoUrl?: string;
  /** Present only while the place is still a draft that may be sent. */
  saveAndSendAction?: FormAction;
}>) {
  const [values, setValues] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [kind, setKind] = useState<"card" | "page">("card");
  const submitting = useRef(false);
  const items = checklist(values, Boolean(photoUrl));

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (submitting.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const changed = (event: FormEvent<HTMLFormElement>) => {
    setDirty(true);
    setValues(readPreviewValues(event.currentTarget));
  };
  const tab = (name: "edit" | "preview", label: string) => <button
    aria-pressed={view === name}
    className={`min-h-11 flex-1 rounded-lg text-sm font-bold ${view === name ? "bg-blue-50 text-primary" : "text-text-secondary"}`}
    onClick={() => setView(name)}
    type="button"
  >{label}</button>;

  return <form
    action={action}
    className="mt-6"
    onChange={changed}
    onInput={changed}
    onSubmit={() => { submitting.current = true; }}
  >
    <div className="mb-4 flex gap-1 rounded-xl border border-border bg-white p-1 lg:hidden" role="group" aria-label="View">
      {tab("edit", "Edit")}{tab("preview", "Preview")}
    </div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
      <div className={`surface-card space-y-6 p-5 sm:p-7 ${view === "preview" ? "hidden lg:block" : ""}`}>
        <div className="rounded-xl bg-surface px-4 py-3 text-sm" data-testid="place-checklist">
          <p className="font-bold">{items.every(({ done, optional }) => done || optional) ? "Everything needed is filled in" : "What is left"}</p>
          <ul className="mt-2 space-y-1">
            {items.map(({ done, label, optional }) => <li className={done ? "text-emerald-800" : optional ? "text-text-secondary" : "text-amber-800"} key={label}>{done ? "Done" : optional ? "Recommended" : "Missing"}: {label}</li>)}
          </ul>
        </div>
        {children}
      </div>
      <aside aria-label="Preview" className={`lg:sticky lg:top-6 ${view === "edit" ? "hidden lg:block" : ""}`}>
        <p className="mb-3 text-sm font-bold">What travelers will see</p>
        <div className="mb-4 flex gap-1 rounded-xl border border-border bg-white p-1" role="group" aria-label="Preview type">
          {(["card", "page"] as const).map((name) => <button
            aria-pressed={kind === name}
            className={`min-h-9 flex-1 rounded-lg text-sm font-bold ${kind === name ? "bg-blue-50 text-primary" : "text-text-secondary"}`}
            key={name}
            onClick={() => setKind(name)}
            type="button"
          >{name === "card" ? "Card" : "Full page"}</button>)}
        </div>
        <div className="lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto">
          {kind === "card"
            ? <PlaceCardPreview byline={`By ${partnerName}`} photoUrl={photoUrl} values={values} />
            : <PlacePagePreview byline={`By ${partnerName}`} photoUrl={photoUrl} values={values} />}
        </div>
        <p className="mt-3 text-center text-xs text-text-secondary">A preview. The real app may look slightly different.</p>
      </aside>
    </div>
    <div className="sticky bottom-0 z-10 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white/95 px-5 py-3 backdrop-blur">
      <p aria-live="polite" className="text-sm text-text-secondary" role="status">
        {dirty ? <span className="font-semibold text-amber-700">You have changes that are not saved.</span> : "No unsaved changes. Travelers keep seeing the current version."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button className="button-secondary min-h-11 px-5" type="submit">Save</button>
        {saveAndSendAction
          ? <button className="button-primary min-h-11 px-5" formAction={saveAndSendAction} type="submit">Save and send to CITYWALK</button>
          : null}
      </div>
    </div>
  </form>;
}
