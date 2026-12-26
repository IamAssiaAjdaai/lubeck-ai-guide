"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { PlaceCardPreview, PlacePagePreview, readPreviewValues, type PlacePreviewValues } from "@/components/place/PlacePreviews";

type FormAction = (formData: FormData) => Promise<void>;

/**
 * The place form with a live preview beside it and one save bar. "Save" always
 * saves; "Save and publish" exists only for roles that may review and publish a
 * draft. Editing a published place never goes live on Save.
 */
export function AdminPlaceEditor({ action, children, initial, photoUrl, saveAndPublishAction }: Readonly<{
  action: FormAction;
  children: ReactNode;
  initial: PlacePreviewValues;
  photoUrl?: string;
  saveAndPublishAction?: FormAction;
}>) {
  const [values, setValues] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [kind, setKind] = useState<"card" | "page">("page");
  const submitting = useRef(false);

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

  return <form action={action} data-step="basics visit" onChange={changed} onInput={changed} onSubmit={() => { submitting.current = true; }}>
    <div className="mt-6 flex gap-1 rounded-xl border border-border bg-white p-1 lg:hidden" role="group" aria-label="Edit or preview">
      {(["edit", "preview"] as const).map((name) => <button
        aria-pressed={view === name}
        className={`min-h-10 flex-1 rounded-lg text-sm font-bold ${view === name ? "bg-blue-50 text-primary" : "text-text-secondary"}`}
        key={name}
        onClick={() => setView(name)}
        type="button"
      >{name === "edit" ? "Edit" : "Preview"}</button>)}
    </div>
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className={`surface-card space-y-6 p-5 sm:p-7 ${view === "preview" ? "hidden lg:block" : ""}`}>
        {children}
      </div>
      <aside aria-label="Preview" className={`lg:sticky lg:top-6 lg:self-start ${view === "edit" ? "hidden lg:block" : ""}`}>
        <p className="mb-3 text-sm font-bold">What travelers will see</p>
        <div className="mb-4 flex gap-1 rounded-xl border border-border bg-white p-1" role="group" aria-label="Preview type">
          {(["page", "card"] as const).map((name) => <button
            aria-pressed={kind === name}
            className={`min-h-9 flex-1 rounded-lg text-sm font-bold ${kind === name ? "bg-blue-50 text-primary" : "text-text-secondary"}`}
            key={name}
            onClick={() => setKind(name)}
            type="button"
          >{name === "card" ? "Card" : "Full page"}</button>)}
        </div>
        <div className="lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto">
          {kind === "card"
            ? <PlaceCardPreview noPhotoText="No approved photo attached yet" photoUrl={photoUrl} values={values} />
            : <PlacePagePreview noPhotoText="No approved photo attached yet" photoUrl={photoUrl} values={values} />}
        </div>
        <p className="mt-3 text-center text-xs text-text-secondary">A preview of the language you are editing. The real app may look slightly different.</p>
      </aside>
    </div>
    <div className="sticky bottom-0 z-10 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white/95 px-5 py-3 backdrop-blur">
      <p aria-live="polite" className="text-sm text-text-secondary" role="status">
        {dirty ? <span className="font-semibold text-amber-700">You have unsaved changes.</span> : "No unsaved changes."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button className="button-secondary min-h-11 px-5" type="submit">Save</button>
        {saveAndPublishAction
          ? <button className="button-primary min-h-11 px-5" formAction={saveAndPublishAction} type="submit">Save and publish</button>
          : null}
      </div>
    </div>
  </form>;
}
