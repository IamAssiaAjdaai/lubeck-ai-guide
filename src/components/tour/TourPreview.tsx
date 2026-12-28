export type TourPreviewValues = Readonly<{
  access: string;
  description: string;
  estimatedDurationMinutes: string;
  shortDescription: string;
  stopIds: readonly string[];
  title: string;
}>;

export function readTourPreviewValues(form: HTMLFormElement): TourPreviewValues {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "");
  return {
    access: text("access"),
    description: text("description"),
    estimatedDurationMinutes: text("estimatedDurationMinutes"),
    shortDescription: text("shortDescription"),
    stopIds: text("stopPlaceIds").split("\n").map((id) => id.trim()).filter(Boolean),
    title: text("title"),
  };
}

/** A walk as a traveler reads it: title, facts, description, then the stops in order. */
export function TourPreview({ placeNames, values }: Readonly<{ placeNames: Readonly<Record<string, string>>; values: TourPreviewValues }>) {
  const facts = [
    `${values.stopIds.length} ${values.stopIds.length === 1 ? "stop" : "stops"}`,
    values.estimatedDurationMinutes ? `${values.estimatedDurationMinutes} min` : "",
    values.access === "city_pass" ? "City Pass" : "Free",
  ].filter(Boolean);
  const overview = values.description.trim() || values.shortDescription.trim();
  return <div className="mx-auto w-full max-w-[19rem] overflow-hidden rounded-[1.6rem] border border-border bg-white shadow-sm" data-testid="tour-preview">
    <div className="space-y-4 p-4">
      <p className="text-lg font-bold break-words">{values.title.trim() || "Walk title"}</p>
      <ul className="flex flex-wrap gap-1.5">{facts.map((fact) => <li className="rounded-full bg-surface px-2.5 py-1 text-[11px]" key={fact}>{fact}</li>)}</ul>
      <p className="text-xs leading-5 break-words whitespace-pre-line">{overview || "The description appears here."}</p>
      <div>
        <p className="text-xs font-bold">Route</p>
        {values.stopIds.length === 0
          ? <p className="mt-1 text-xs text-text-secondary">Add stops to see the route.</p>
          : <ol className="mt-2 space-y-1.5 text-xs">{values.stopIds.map((id, index) => <li className="flex gap-2" key={`${id}-${index}`}><span className="font-bold text-primary">{index + 1}</span><span className="break-words">{placeNames[id] ?? "Place"}</span></li>)}</ol>}
      </div>
    </div>
  </div>;
}
