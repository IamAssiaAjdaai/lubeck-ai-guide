import { describe, expect, it, vi } from "vitest";
import { HOW_IT_WORKS_KEY, hasSeenHowItWorks, markHowItWorksSeen } from "../src/lib/howItWorks";
import { howItWorksCopy } from "../src/lib/howItWorksCopy";

const locales = ["en", "de", "es", "nl", "da", "sv", "ar"] as const;

describe("how it works intro", () => {
  it("has three steps and every label in all seven languages", () => {
    for (const locale of locales) {
      const copy = howItWorksCopy[locale];
      expect(copy.steps).toHaveLength(3);
      for (const text of [copy.title, copy.next, copy.done, copy.skip, ...copy.steps.flatMap(s => [s.title, s.body])]) expect(text.length).toBeGreaterThan(2);
      expect(copy.progress).toContain("{n}");
      expect(copy.progress).toContain("{total}");
    }
  });

  it("remembers that the intro was seen", async () => {
    const store = new Map<string, string>();
    const storage = { getItem: async (k: string) => store.get(k) ?? null, setItem: async (k: string, v: string) => { store.set(k, v); } };
    expect(await hasSeenHowItWorks(storage)).toBe(false);
    await markHowItWorksSeen(storage);
    expect(store.get(HOW_IT_WORKS_KEY)).toBe("seen");
    expect(await hasSeenHowItWorks(storage)).toBe(true);
  });

  it("never blocks the app when storage fails", async () => {
    const broken = { getItem: vi.fn().mockRejectedValue(new Error("x")), setItem: vi.fn().mockRejectedValue(new Error("x")) };
    expect(await hasSeenHowItWorks(broken)).toBe(true);
    await expect(markHowItWorksSeen(broken)).resolves.toBeUndefined();
  });
});
