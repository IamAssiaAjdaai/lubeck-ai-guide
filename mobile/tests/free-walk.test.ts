import { beforeEach, expect, it, vi } from "vitest";
import { freeWalkUsed, markFreeWalkUsed } from "../src/lib/freeWalk";

const storage = vi.hoisted(() => ({ values: new Map<string, string>(), broken: false }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {
  getItem: async (key: string) => { if (storage.broken) throw new Error("disk"); return storage.values.get(key) ?? null; },
  setItem: async (key: string, value: string) => { storage.values.set(key, value); },
} }));
beforeEach(() => { storage.values.clear(); storage.broken = false; });

it("remembers the used free walk per city", async () => {
  expect(await freeWalkUsed("lubeck")).toBe(false);
  await markFreeWalkUsed("lubeck");
  expect(await freeWalkUsed("lubeck")).toBe(true);
  expect(await freeWalkUsed("hamburg")).toBe(false);
});
it("never takes the free walk away because storage cannot be read", async () => {
  await markFreeWalkUsed("lubeck");
  storage.broken = true;
  expect(await freeWalkUsed("lubeck")).toBe(false);
});
