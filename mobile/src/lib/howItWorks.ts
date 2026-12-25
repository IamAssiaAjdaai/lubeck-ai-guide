import AsyncStorage from "@react-native-async-storage/async-storage";

export const HOW_IT_WORKS_KEY = "citywalk:how-it-works:v1";

type Storage = Pick<typeof AsyncStorage, "getItem" | "setItem">;

/** True when the intro was already shown. A broken storage bridge counts as seen: the intro must never block the app. */
export async function hasSeenHowItWorks(storage: Storage = AsyncStorage): Promise<boolean> {
  try {
    return (await storage.getItem(HOW_IT_WORKS_KEY)) === "seen";
  } catch {
    return true;
  }
}

export async function markHowItWorksSeen(storage: Storage = AsyncStorage): Promise<void> {
  try {
    await storage.setItem(HOW_IT_WORKS_KEY, "seen");
  } catch {
    // Optional: the intro may show once more.
  }
}
