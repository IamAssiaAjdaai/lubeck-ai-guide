import { createCuratedProgress, curatedResumeIndex, markCuratedStop, parseCuratedProgress, reopenPreviousCuratedStop, setCuratedExecutionState, type CuratedExecutionState, type CuratedProgress } from "@citywalk/traveler-core";
import type { WalkStore } from "./walkStorage";
export const CURATED_PROGRESS_STORAGE_PREFIX = "citywalk:native:v1:curated:";
const key = (city: string, tour: string) => `${CURATED_PROGRESS_STORAGE_PREFIX}${city}:${tour}`;
const defaultStore = async (): Promise<WalkStore> => (await import("@react-native-async-storage/async-storage")).default;
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();
/** Lets app-level UI (the active walk bar) refresh after any progress write. */
export function subscribeCuratedProgress(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
function mutate<T>(work: () => Promise<T>) { const result = queue.then(work, work); queue = result.catch(() => undefined); void result.then(() => { listeners.forEach(listener => listener()); }, () => undefined); return result; }
const releaseListeners = new Set<(href?: string) => void>();
/** Fires when narration should stop: for one stop the walk left, or (no href) when another walk took over. */
export function subscribeNarrationRelease(listener: (href?: string) => void) { releaseListeners.add(listener); return () => { releaseListeners.delete(listener); }; }
export function releaseNarration(href?: string) { releaseListeners.forEach(listener => listener(href)); }
/** The place page a stop's narration belongs to. */
export const stopNarrationHref = (city: string, place: string) => `/city/${city}/place/${place}`;
function releaseStop(progress: CuratedProgress) {
  const index = curatedResumeIndex(progress);
  if (index >= 0) releaseNarration(stopNarrationHref(progress.citySlug, progress.stopSlugs[index]!));
}

/** One walk runs at a time: pauses every other running tour and keeps its progress. */
async function pauseRunning(target: WalkStore, keep?: string) {
  const all = (target as WalkStore & { getAllKeys?(): Promise<readonly string[]> });
  if (!all.getAllKeys) return;
  let paused = false;
  for (const other of await all.getAllKeys()) {
    if (other === keep || !other.startsWith(CURATED_PROGRESS_STORAGE_PREFIX)) continue;
    try {
      const raw = await target.getItem(other);
      const record = raw === null ? undefined : parseCuratedProgress(JSON.parse(raw));
      if (!record || (record.executionState ?? "active") !== "active" || curatedResumeIndex(record) < 0) continue;
      await target.setItem(other, JSON.stringify(setCuratedExecutionState(record, "paused")));
      paused = true;
    } catch { /* An unreadable record of another tour must not block this walk. */ }
  }
  if (paused) releaseNarration();
}

/** Called when a walk of the traveler's own starts. */
export function pauseCuratedWalks(store?: WalkStore) {
  return mutate(async () => pauseRunning(store ?? await defaultStore()));
}

export async function loadCuratedProgress(city: string, tour: string, store?: WalkStore) {
  const raw = await (store ?? await defaultStore()).getItem(key(city, tour));
  if (raw === null) return undefined;
  let value: unknown; try { value = JSON.parse(raw); } catch { throw Error("Invalid curated progress"); }
  const progress = parseCuratedProgress(value);
  if (!progress || progress.citySlug !== city || progress.tourSlug !== tour) throw Error("Invalid curated progress");
  return progress;
}
export function openCuratedProgress(city: string, tour: string, stops: readonly string[], store?: WalkStore) {
  return mutate(async () => {
    const fresh = createCuratedProgress(city, tour, stops), target = store ?? await defaultStore();
    const previous = await loadCuratedProgress(city, tour, target);
    if (previous) {
      if (JSON.stringify(previous.stopSlugs) !== JSON.stringify(stops)) throw Error("Curated tour changed");
      return previous;
    }
    await target.setItem(key(city, tour), JSON.stringify(fresh));
    await pauseRunning(target, key(city, tour));
    return fresh;
  });
}
export function updateCuratedProgress(expected: CuratedProgress, index: number, status: "visited" | "skipped", store?: WalkStore) {
  return mutate(async () => {
    const target = store ?? await defaultStore();
    const current = await loadCuratedProgress(expected.citySlug, expected.tourSlug, target);
    if (!current || JSON.stringify(current) !== JSON.stringify(parseCuratedProgress(expected))) throw Error("Curated progress changed");
    const next = markCuratedStop(current, index, status);
    await target.setItem(key(next.citySlug, next.tourSlug), JSON.stringify(next));
    releaseStop(current); return next;
  });
}

export function stepBackCuratedProgress(expected: CuratedProgress, store?: WalkStore) {
  return mutate(async () => {
    const target = store ?? await defaultStore();
    const current = await loadCuratedProgress(expected.citySlug, expected.tourSlug, target);
    if (!current || JSON.stringify(current) !== JSON.stringify(parseCuratedProgress(expected))) throw Error("Curated progress changed");
    const next = reopenPreviousCuratedStop(current);
    await target.setItem(key(next.citySlug, next.tourSlug), JSON.stringify(next));
    releaseStop(current); return next;
  });
}

/** Compare against the reviewed record under the same queue as stop progression. */
export function changeCuratedExecutionState(expected: CuratedProgress, state: CuratedExecutionState, store?: WalkStore) {
  return mutate(async () => {
    const target = store ?? await defaultStore();
    const current = await loadCuratedProgress(expected.citySlug, expected.tourSlug, target);
    if (!current || JSON.stringify(current) !== JSON.stringify(parseCuratedProgress(expected))) throw Error("Curated progress changed");
    const next = setCuratedExecutionState(current, state);
    await target.setItem(key(next.citySlug, next.tourSlug), JSON.stringify(next));
    if (state === "active") await pauseRunning(target, key(next.citySlug, next.tourSlug));
    else releaseStop(current);
    return next;
  });
}
