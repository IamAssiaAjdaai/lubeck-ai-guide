/**
 * Without a City Pass a traveler builds one walk of their own per city.
 * The note lives on the device only, so reinstalling the app gives the free walk back.
 */
const key = (citySlug: string) => `citywalk:native:v2:free-walk:${citySlug}`;

async function store() {
  return (await import("@react-native-async-storage/async-storage")).default;
}

export async function freeWalkUsed(citySlug: string): Promise<boolean> {
  // Unreadable storage never takes the free walk away.
  try { return Boolean(await (await store()).getItem(key(citySlug))); } catch { return false; }
}

export async function markFreeWalkUsed(citySlug: string): Promise<void> {
  try { await (await store()).setItem(key(citySlug), "1"); } catch { /* the walk itself is already stored */ }
}
