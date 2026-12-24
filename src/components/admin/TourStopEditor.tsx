"use client";

import { ArrowDown, ArrowUp, GripVertical, Plus, Search, Trash2 } from "lucide-react";
import { useId, useMemo, useState } from "react";

import { moveItem, projectStops, searchPlaces, summarizeWalk, type BuilderPlace } from "@/lib/admin/walkBuilder";

type StopPlace = Readonly<{ id: number; cityId: number; name: string }> & Partial<Omit<BuilderPlace, "id" | "cityId" | "name">>;

const MAP_W = 480;
const MAP_H = 260;

function complete(place: StopPlace): BuilderPlace | null {
  return place.lat === undefined || place.lng === undefined
    ? null
    : { id: place.id, cityId: place.cityId, name: place.name, lat: place.lat, lng: place.lng, visitMinutes: place.visitMinutes ?? 0, published: place.published ?? true };
}

function formatKm(meters: number) {
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`;
}

export function TourStopEditor({
  initialStopIds,
  places,
}: Readonly<{
  initialStopIds: readonly number[];
  places: readonly StopPlace[];
}>) {
  const [stopIds, setStopIds] = useState([...initialStopIds]);
  const [query, setQuery] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const searchId = useId();
  const placeById = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);
  const stops = stopIds.map((id) => placeById.get(id)).filter((place): place is StopPlace => Boolean(place));
  const mappedStops = stops.map(complete).filter((place): place is BuilderPlace => place !== null);
  const summary = summarizeWalk(mappedStops);
  const results = searchPlaces(places, query, stopIds);
  const points = projectStops(mappedStops, MAP_W, MAP_H);
  const nameOf = (id: number) => placeById.get(id)?.name ?? `Place #${id}`;

  function add(id: number) {
    setStopIds((current) => (current.includes(id) ? current : [...current, id]));
    setAnnouncement(`${nameOf(id)} added as stop ${stopIds.length + 1}.`);
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= stopIds.length) return;
    setStopIds((current) => moveItem(current, from, to));
    setAnnouncement(`${nameOf(stopIds[from]!)} moved to stop ${to + 1}.`);
  }

  return (
    <fieldset className="min-w-0 rounded-xl border border-border p-4">
      <legend className="px-2 text-sm font-bold">2–3 · Choose stops & arrange the route</legend>
      <input name="stopPlaceIds" type="hidden" value={stopIds.join("\n")} />
      <p aria-live="polite" className="sr-only">{announcement}</p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <label className="text-sm font-semibold" htmlFor={searchId}>Find a place to add</label>
          <div className="relative mt-1">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
            <input
              autoComplete="off"
              className="min-h-11 w-full rounded-xl border border-border bg-white pl-9 pr-3 text-sm"
              id={searchId}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (results[0]) add(results[0].id); } }}
              placeholder="Search this city's places"
              type="search"
              value={query}
            />
          </div>
          <ul aria-label="Places you can add" className="mt-2 max-h-64 space-y-1 overflow-y-auto">
            {results.map((place) => (
              <li className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50" key={place.id}>
                <span className="min-w-0 flex-1 truncate text-sm">{place.name}</span>
                {place.published === false ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">Not published</span> : null}
                <button aria-label={`Add ${place.name}`} className="button-secondary min-h-9 px-3 text-sm" onClick={() => add(place.id)} type="button">
                  <Plus aria-hidden="true" size={15} /> Add
                </button>
              </li>
            ))}
            {results.length === 0 ? <li className="px-2 py-2 text-sm text-text-secondary">{query ? "No matching places." : "Every place is already in this walk."}</li> : null}
          </ul>
        </div>

        <div className="min-w-0">
          <svg aria-label={mappedStops.length ? `Map preview of ${mappedStops.length} stops in order` : "Map preview: add stops to see the route"} className="h-auto w-full rounded-xl border border-border bg-slate-50" role="img" viewBox={`0 0 ${MAP_W} ${MAP_H}`}>
            {points.length > 1 ? <polyline fill="none" points={points.map(({ x, y }) => `${x},${y}`).join(" ")} stroke="currentColor" strokeDasharray="6 5" strokeWidth={2.5} className="text-primary" /> : null}
            {points.map(({ x, y }, index) => (
              <g key={mappedStops[index]!.id}>
                <circle className={mappedStops[index]!.published ? "fill-primary" : "fill-amber-500"} cx={x} cy={y} r={12} />
                <text className="fill-white text-[11px] font-bold" dominantBaseline="central" textAnchor="middle" x={x} y={y}>{index + 1}</text>
              </g>
            ))}
            {points.length === 0 ? <text className="fill-slate-400 text-sm" textAnchor="middle" x={MAP_W / 2} y={MAP_H / 2}>Add stops to preview the route</text> : null}
          </svg>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-lg bg-slate-50 p-2"><dt className="text-xs text-text-secondary">Distance*</dt><dd className="font-bold">{formatKm(summary.straightLineMeters)}</dd></div>
            <div className="rounded-lg bg-slate-50 p-2"><dt className="text-xs text-text-secondary">Walking*</dt><dd className="font-bold">{summary.walkingMinutes} min</dd></div>
            <div className="rounded-lg bg-slate-50 p-2"><dt className="text-xs text-text-secondary">With visits</dt><dd className="font-bold">{summary.totalMinutes} min</dd></div>
          </dl>
          <p className="mt-1 text-xs text-text-secondary">*Straight lines between stops, so the real walk is longer. Use it to compare orders, not as the published duration.</p>
        </div>
      </div>

      {summary.unpublishedStops > 0 ? (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="status">
          {summary.unpublishedStops} stop{summary.unpublishedStops === 1 ? " is" : "s are"} not published. The walk can only be published once every stop is.
        </p>
      ) : null}
      {stopIds.length === 0 ? <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-text-secondary">No stops yet. Search for the first place travelers should visit.</p> : null}
      <ol className="mt-4 space-y-2">
        {stopIds.map((id, index) => (
          <li
            className={`flex items-center gap-2 rounded-xl bg-slate-50 p-2 ${dragIndex === index ? "opacity-50" : ""}`}
            draggable
            key={id}
            onDragEnd={() => setDragIndex(null)}
            onDragOver={(event) => event.preventDefault()}
            onDragStart={(event) => { setDragIndex(index); event.dataTransfer.effectAllowed = "move"; }}
            onDrop={(event) => { event.preventDefault(); if (dragIndex !== null) move(dragIndex, index); setDragIndex(null); }}
          >
            <GripVertical aria-hidden="true" className="shrink-0 cursor-grab text-text-secondary" size={17} />
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-xs font-bold">{index + 1}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{nameOf(id)}</span>
            {placeById.get(id)?.published === false ? <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 sm:inline">Not published</span> : null}
            <button aria-label={`Move stop ${index + 1} up`} className="grid size-11 place-items-center rounded-lg hover:bg-white" disabled={index === 0} onClick={() => move(index, index - 1)} type="button"><ArrowUp aria-hidden="true" size={17} /></button>
            <button aria-label={`Move stop ${index + 1} down`} className="grid size-11 place-items-center rounded-lg hover:bg-white" disabled={index === stopIds.length - 1} onClick={() => move(index, index + 1)} type="button"><ArrowDown aria-hidden="true" size={17} /></button>
            <button aria-label={`Remove stop ${index + 1}`} className="grid size-11 place-items-center rounded-lg text-red-700 hover:bg-white" onClick={() => { setStopIds((current) => current.filter((stopId) => stopId !== id)); setAnnouncement(`${nameOf(id)} removed.`); }} type="button"><Trash2 aria-hidden="true" size={17} /></button>
          </li>
        ))}
      </ol>
    </fieldset>
  );
}
