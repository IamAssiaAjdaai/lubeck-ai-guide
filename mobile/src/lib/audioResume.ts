import type { WalkStore } from "./walkStorage";

/** Remembers where a traveler paused each narration so playback resumes there (#498). */
export const AUDIO_RESUME_STORAGE_KEY = "citywalk:native:v1:audio-resume";
const MAX_ENTRIES = 50;
/** Positions this close to either end restart from the beginning instead. */
export const AUDIO_RESUME_MARGIN_SECONDS = 5;

type Positions = Record<string, { at: number; seconds: number }>;
const defaultStore = async (): Promise<WalkStore> => (await import("@react-native-async-storage/async-storage")).default;
let queue: Promise<unknown> = Promise.resolve();
function mutate<T>(work: () => Promise<T>) { const result = queue.then(work, work); queue = result.catch(() => undefined); return result; }

/** Query strings can carry short-lived tokens; the asset path identifies the narration. */
export function audioResumeKey(source: string): string {
  return source.split(/[?#]/, 1)[0] ?? source;
}

async function read(store: WalkStore): Promise<Positions> {
  try {
    const value: unknown = JSON.parse((await store.getItem(AUDIO_RESUME_STORAGE_KEY)) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, entry]) =>
      entry && typeof entry === "object" && Number.isFinite(entry.seconds) && entry.seconds > 0 && Number.isFinite(entry.at)));
  } catch {
    return {};
  }
}

export async function loadAudioResumePosition(source: string, store?: WalkStore): Promise<number | undefined> {
  try {
    return (await read(store ?? await defaultStore()))[audioResumeKey(source)]?.seconds;
  } catch {
    return undefined;
  }
}

/** Saves a position, or forgets it when it is near the start or the end. */
export function saveAudioResumePosition(source: string, seconds: number, duration: number, store?: WalkStore): Promise<void> {
  return mutate(async () => {
    const target = store ?? await defaultStore();
    const positions = await read(target);
    const key = audioResumeKey(source);
    const keep = Number.isFinite(seconds) && seconds >= AUDIO_RESUME_MARGIN_SECONDS &&
      (!(duration > 0) || seconds <= duration - AUDIO_RESUME_MARGIN_SECONDS);
    if (keep) positions[key] = { at: Date.now(), seconds: Math.floor(seconds) };
    else if (positions[key]) delete positions[key];
    else return;
    const kept = Object.entries(positions).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_ENTRIES);
    await target.setItem(AUDIO_RESUME_STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)));
  }).catch(() => undefined);
}
