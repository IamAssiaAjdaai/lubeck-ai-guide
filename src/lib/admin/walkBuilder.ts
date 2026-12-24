import { calculateDistanceMeters, estimateWalkingMinutes } from "@citywalk/traveler-core";

/** A city place as the walk builder sees it (#515). */
export type BuilderPlace = Readonly<{
  id: number;
  cityId: number;
  name: string;
  lat: number;
  lng: number;
  visitMinutes: number;
  published: boolean;
}>;

export type WalkSummary = Readonly<{
  /** Straight-line distance between consecutive stops: a lower bound, not a pedestrian route. */
  straightLineMeters: number;
  walkingMinutes: number;
  visitMinutes: number;
  totalMinutes: number;
  unpublishedStops: number;
}>;

export function summarizeWalk(stops: readonly BuilderPlace[]): WalkSummary {
  let meters = 0;
  for (let i = 1; i < stops.length; i += 1) {
    meters += calculateDistanceMeters(stops[i - 1]!, stops[i]!) ?? 0;
  }
  const walkingMinutes = stops.length > 1 ? estimateWalkingMinutes(meters) ?? 0 : 0;
  const visitMinutes = stops.reduce((sum, stop) => sum + (Number.isFinite(stop.visitMinutes) ? stop.visitMinutes : 0), 0);
  return {
    straightLineMeters: Math.round(meters),
    walkingMinutes,
    visitMinutes,
    totalMinutes: walkingMinutes + visitMinutes,
    unpublishedStops: stops.filter(({ published }) => !published).length,
  };
}

/** Moves one item; out-of-range moves return the list unchanged. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items];
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

const fold = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase();

/** Places not yet in the walk whose name contains the query (accent-insensitive). */
export function searchPlaces<T extends Readonly<{ id: number; name: string }>>(places: readonly T[], query: string, exclude: readonly number[], limit = 8): T[] {
  const needle = fold(query.trim());
  const taken = new Set(exclude);
  return places
    .filter((place) => !taken.has(place.id) && (!needle || fold(place.name).includes(needle)))
    .slice(0, limit);
}

/** Projects stops into an SVG box (equirectangular, fine at city scale). */
export function projectStops(stops: readonly Pick<BuilderPlace, "lat" | "lng">[], width: number, height: number, pad = 24) {
  if (stops.length === 0) return [];
  const lats = stops.map(({ lat }) => lat);
  const lngs = stops.map(({ lng }) => lng);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const xScale = Math.cos((midLat * Math.PI) / 180);
  const minX = Math.min(...lngs) * xScale;
  const maxX = Math.max(...lngs) * xScale;
  const minY = Math.min(...lats);
  const maxY = Math.max(...lats);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = Math.min(width - pad * 2, height - pad * 2) / span;
  const offsetX = (width - (maxX - minX) * scale) / 2;
  const offsetY = (height - (maxY - minY) * scale) / 2;
  return stops.map(({ lat, lng }) => ({
    x: Math.round((lng * xScale - minX) * scale + offsetX),
    y: Math.round((maxY - lat) * scale + offsetY),
  }));
}
