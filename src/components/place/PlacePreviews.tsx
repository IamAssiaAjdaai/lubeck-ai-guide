"use client";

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
export function PlaceCardPreview({ byline, noPhotoText = "Your photo appears here once CITYWALK has approved it", photoUrl, values }: Readonly<{ byline?: string; noPhotoText?: string; photoUrl?: string; values: PlacePreviewValues }>) {
  const details = [CATEGORY[values.category], values.durationMinutes ? `${values.durationMinutes} min` : "", ENVIRONMENT[values.environment]].filter(Boolean).join(" · ");
  return <div className="mx-auto w-full max-w-[17rem] rounded-[1.6rem] border border-border bg-white p-3 shadow-sm" data-testid="place-preview">
    {photoUrl
      // eslint-disable-next-line @next/next/no-img-element -- private, short-lived URL that must not be cached or resized
      ? <img alt="" className="aspect-[4/3] w-full rounded-2xl object-cover" src={photoUrl} />
      : <div className="grid aspect-[4/3] w-full place-items-center rounded-2xl bg-surface px-4 text-center text-xs text-text-secondary">{noPhotoText}</div>}
    <p className="mt-3 text-base font-bold break-words">{values.name.trim() || "Place name"}</p>
    <p className="mt-1 text-xs text-text-secondary">{details}</p>
    <p className="mt-2 text-xs leading-5 break-words">{values.shortDescription.trim() || "A short description appears here."}</p>
    {byline ? <p className="mt-3 text-[11px] text-text-secondary">{byline}</p> : null}
  </div>;
}

/** The place page as a traveler reads it: overview first, then story and practical details. */
export function PlacePagePreview({ byline, noPhotoText = "Your photo appears here once CITYWALK has approved it", photoUrl, values }: Readonly<{ byline?: string; noPhotoText?: string; photoUrl?: string; values: PlacePreviewValues }>) {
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
      : <div className="grid aspect-[4/3] w-full place-items-center bg-surface px-4 text-center text-xs text-text-secondary">{noPhotoText}</div>}
    <div className="space-y-4 p-4">
      <div>
        <p className="text-lg font-bold break-words">{values.name.trim() || "Place name"}</p>
        {byline ? <p className="mt-1 text-[11px] text-text-secondary">{byline}</p> : null}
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
