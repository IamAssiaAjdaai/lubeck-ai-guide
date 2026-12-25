import { curatedResumeIndex, parseCuratedProgress, type CuratedProgress } from "@citywalk/traveler-core";
import { CURATED_PROGRESS_STORAGE_PREFIX } from "./curatedProgressStorage";

export type ActiveCuratedWalk = Readonly<{ citySlug: string; tourSlug: string; stopSlugs: readonly string[]; index: number }>;

/** The most recently updated walk that is still running: active (or legacy) with a pending stop. */
export function pickActiveCuratedWalk(records: readonly (CuratedProgress | undefined)[]): ActiveCuratedWalk | undefined {
  let best: CuratedProgress | undefined;
  for (const record of records) {
    if (!record || (record.executionState !== undefined && record.executionState !== "active")) continue;
    if (curatedResumeIndex(record) < 0) continue;
    if (!best || record.updatedAt > best.updatedAt) best = record;
  }
  return best ? { citySlug: best.citySlug, tourSlug: best.tourSlug, stopSlugs: best.stopSlugs, index: curatedResumeIndex(best) } : undefined;
}

type KeyValueStore = { getAllKeys(): Promise<readonly string[]>; getItem(key: string): Promise<string | null> };

export async function loadActiveCuratedWalk(store?: KeyValueStore) {
  const target = store ?? (await import("@react-native-async-storage/async-storage")).default;
  const keys = (await target.getAllKeys()).filter(key => key.startsWith(CURATED_PROGRESS_STORAGE_PREFIX));
  const records = await Promise.all(keys.map(async key => {
    try {
      const raw = await target.getItem(key);
      return raw === null ? undefined : parseCuratedProgress(JSON.parse(raw));
    } catch { return undefined; }
  }));
  return pickActiveCuratedWalk(records);
}
