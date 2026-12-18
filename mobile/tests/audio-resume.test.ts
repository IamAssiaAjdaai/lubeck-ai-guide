import { describe, expect, it } from "vitest";
import { AUDIO_RESUME_STORAGE_KEY, audioResumeKey, loadAudioResumePosition, saveAudioResumePosition } from "../src/lib/audioResume";

function memory() {
  const data = new Map<string, string>();
  return { data, getItem: async (key: string) => data.get(key) ?? null, setItem: async (key: string, value: string) => { data.set(key, value); }, removeItem: async (key: string) => { data.delete(key); } };
}
const src = "https://getcitywalk.com/api/media/holstentor-en.mp3";

describe("[C2] narration resume position", () => {
  it("keys by asset path so rotating query tokens still resume", () => {
    expect(audioResumeKey(`${src}?token=a`)).toBe(src);
    expect(audioResumeKey(`${src}#t=3`)).toBe(src);
  });
  it("saves, loads and forgets positions near the start or the end", async () => {
    const store = memory();
    await saveAudioResumePosition(`${src}?token=a`, 42.7, 300, store);
    expect(await loadAudioResumePosition(`${src}?token=b`, store)).toBe(42);
    await saveAudioResumePosition(src, 297, 300, store);
    expect(await loadAudioResumePosition(src, store)).toBeUndefined();
    await saveAudioResumePosition(src, 60, 300, store);
    await saveAudioResumePosition(src, 2, 300, store);
    expect(await loadAudioResumePosition(src, store)).toBeUndefined();
  });
  it("ignores corrupt storage and keeps only the 50 most recent narrations", async () => {
    const store = memory();
    store.data.set(AUDIO_RESUME_STORAGE_KEY, "{not json");
    expect(await loadAudioResumePosition(src, store)).toBeUndefined();
    for (let i = 0; i < 55; i++) await saveAudioResumePosition(`${src}/${i}`, 30, 300, store);
    expect(Object.keys(JSON.parse(store.data.get(AUDIO_RESUME_STORAGE_KEY)!)).length).toBe(50);
  });
});
