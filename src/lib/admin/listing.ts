/** Shared, pure helpers for Admin content lists (#518). */
export type StatusTone = "success" | "warning" | "danger" | "neutral";

/** Publication and media lifecycle states mapped to a tone; always shown with a text badge too. */
export function statusTone(status: string): StatusTone {
  if (status === "published" || status === "approved") return "success";
  if (status === "draft" || status === "in_review" || status === "pending_review" || status === "uploading") return "warning";
  if (status === "archived" || status === "rejected") return "danger";
  return "neutral";
}

export type PlaceReadiness = Readonly<{ image: boolean; source: boolean; visitInfo: boolean }>;

export function readinessScore(readiness: PlaceReadiness): number {
  return Number(readiness.image) + Number(readiness.source) + Number(readiness.visitInfo);
}

export function missingReadiness(readiness: PlaceReadiness): string[] {
  return [
    readiness.image ? null : "image",
    readiness.source ? null : "source",
    readiness.visitInfo ? null : "visit info",
  ].filter((item): item is string => item !== null);
}

/** "2/3" style locale completeness; null total means the city has no languages yet. */
export function localeProgress(done: number, total: number): string {
  return total > 0 ? `${Math.min(done, total)}/${total}` : String(done);
}

export function matchesListQuery(query: string | undefined, values: readonly (string | null | undefined)[]): boolean {
  const needle = query?.trim().toLowerCase();
  if (!needle) return true;
  return values.some((value) => value?.toLowerCase().includes(needle));
}
