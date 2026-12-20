export type ClusterItem = { slug: string; coordinates: { lat: number; lng: number } };
export type PinCluster<T extends ClusterItem> = { key: string; items: T[]; lat: number; lng: number };

/** Pins closer than about `pixels` on screen at this zoom share one cluster. Stable: same input, same groups. */
export function clusterPins<T extends ClusterItem>(items: readonly T[], zoom: number, pixels = 56): PinCluster<T>[] {
  const cell = (pixels * 360) / (256 * 2 ** zoom);
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = `${Math.floor(item.coordinates.lng / cell)}:${Math.floor(item.coordinates.lat / cell)}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()].map(members => ({
    key: members.length === 1 ? members[0].slug : members.map(item => item.slug).sort().join("+"),
    items: members,
    lat: members.reduce((sum, item) => sum + item.coordinates.lat, 0) / members.length,
    lng: members.reduce((sum, item) => sum + item.coordinates.lng, 0) / members.length,
  }));
}
