"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

type FormAction = (formData: FormData) => Promise<void>;

export type PlacePreviewValues = Readonly<{
  address: string;
  admissionPrice: string;
  category: string;
  description: string;
  durationMinutes: string;
  environment: string;
  name: string;
  openingHours: string;
  openingHoursNote: string;
  phone: string;
  pricing: string;
  shortDescription: string;
  story: string;
  website: string;
}>;

const CATEGORY: Readonly<Record<string, string>> = { see: "See", eat: "Eat and drink", fun: "Fun" };
const ENVIRONMENT: Readonly<Record<string, string>> = { indoor: "Indoor", outdoor: "Outdoor", mixed: "Indoor and outdoor" };
const PRICING: Readonly<Record<string, string>> = { free: "Free", paid: "Paid", mixed: "Partly free", unknown: "Admission not sure" };
const SHORT_MINIMUM = 40;

/** How the place card reads for a traveler. Pure, so it is easy to test. */
export function PlaceCardPreview({ partnerName, photoUrl, values }: Readonly<{ partnerName: string; photoUrl?: string; values: PlacePreviewValues }>) {
  const details = [CATEGORY[values.category], values.durationMinutes ? `${values.durationMinutes} min` : "", ENVIRONMENT[values.environment]].filter(Boolean).join(" · ");
  return <div className="mx-auto w-full max-w-[17rem] rounded-[1.6rem] border border-border bg-white p-3 shadow-sm" data-testid="place-preview">
    {photoUrl
      // eslint-disable-next-line @next/next/no-img-element -- private, short-lived URL that must not be cached or resized
      ? <img alt="" className="aspect-[4/3] w-full rounded-2xl object-cover" src={photoUrl} />
      : <div className="grid aspect-[4/3] w-full place-items-center rounded-2xl bg-surface px-4 text-center text-xs text-text-secondary">Your photo appears here once CITYWALK has approved it</div>}
    <p className="mt-3 text-base font-bold break-words">{values.name.trim() || "Place name"}</p>
    <p className="mt-1 text-xs text-text-secondary">{details}</p>
    <p className="mt-2 text-xs leading-5 break-words">{values.shortDescription.trim() || "A short description appears here."}</p>
    <p className="mt-3 text-[11px] text-text-secondary">By {partnerName}</p>
  </div>;
}

/** The place page as a traveler reads it: overview first, then story and practical details. */
export function PlacePagePreview({ partnerName, photoUrl, values }: Readonly<{ partnerName: string; photoUrl?: string; values: PlacePreviewValues }>) {
  const overview = values.description.trim() || values.shortDescription.trim();
  const story = values.story.trim();
  const facts = [
    CATEGORY[values.category], values.durationMinutes ? `${values.durationMinutes} min` : "", ENVIRONMENT[values.environment],
    [PRICING[values.pricing], values.admissionPrice.trim()].filter(Boolean).join(", "),
  ].filter(Boolean);
  const rows = [["Address", values.address], ["Phone", values.phone], ["Website", values.website], ["Opening hours", values.openingHours], ["Note", values.openingHoursNote]]
    .filter(([, value]) => value?.trim());
  return <div className="mx-auto w-full max-w-[19rem] overflow-hidden rounded-[1.6rem] border border-border bg-white shadow-sm" data-testid="place-page-preview">
    {photoUrl
      // eslint-disable-next-line @next/next/no-img-element -- private, short-lived URL that must not be cached or resized
      ? <img alt="" className="aspect-[4/3] w-full object-cover" src={photoUrl} />
      : <div className="grid aspect-[4/3] w-full place-items-center bg-surface px-4 text-center text-xs text-text-secondary">Your photo appears here once CITYWALK has approved it</div>}
    <div className="space-y-4 p-4">
      <div>
        <p className="text-lg font-bold break-words">{values.name.trim() || "Place name"}</p>
        <p className="mt-1 text-[11px] text-text-secondary">By {partnerName}</p>
      </div>
      <ul className="flex flex-wrap gap-1.5">{facts.map((fact) => <li className="rounded-full bg-surface px-2.5 py-1 text-[11px]" key={fact}>{fact}</li>)}</ul>
      <div>
        <p className="text-xs font-bold">Overview</p>
        <p className="mt-1 text-xs leading-5 break-words whitespace-pre-line">{overview || "The full description appears here."}</p>
      </div>
      {story ? <div><p className="text-xs font-bold">Story</p><p className="mt-1 text-xs leading-5 break-words whitespace-pre-line">{story}</p></div> : null}
      {rows.length > 0 ? <dl className="space-y-2 border-t border-border pt-3 text-xs">
        {rows.map(([label, value]) => <div key={label}><dt className="font-bold">{label}</dt><dd className="break-words whitespace-pre-line text-text-secondary">{value}</dd></div>)}
      </dl> : null}
    </div>
  </div>;
}

export function readPreviewValues(form: HTMLFormElement): PlacePreviewValues {
  const data = new FormData(form);
  const text = (key: string) => String(data.get(key) ?? "");
  return {
    address: text("address"), admissionPrice: text("admissionPrice"), category: text("category"), description: text("description"),
    durationMinutes: text("durationMinutes"), environment: text("environment"), name: text("name"), openingHours: text("openingHours"),
    openingHoursNote: text("openingHoursNote"), phone: text("phone"), pricing: text("pricing"), shortDescription: text("shortDescription"),
    story: text("story"), website: text("website"),
  };
}

/** What is still missing in what the partner has typed, in plain words. */
export function checklist(values: PlacePreviewValues, hasPhoto: boolean): readonly Readonly<{ done: boolean; label: string; optional?: true }>[] {
  return [
    { done: values.name.trim().length > 0, label: "Name" },
    { done: values.shortDescription.trim().length >= SHORT_MINIMUM, label: `Short description, at least ${SHORT_MINIMUM} characters` },
    { done: Number(values.durationMinutes) >= 1, label: "Visit length" },
    { done: hasPhoto, label: "A photo with its credit", optional: true },
  ];
}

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
            ? <PlaceCardPreview partnerName={partnerName} photoUrl={photoUrl} values={values} />
            : <PlacePagePreview partnerName={partnerName} photoUrl={photoUrl} values={values} />}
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
