import { getConfiguredApiOrigin } from "./environment";

export const DRAFT_PREVIEW_KINDS = ["place", "tour", "city"] as const;
export type DraftPreview = Readonly<{
  kind: (typeof DRAFT_PREVIEW_KINDS)[number];
  cityName: string | null;
  title: string;
  shortDescription: string | null;
  sections: readonly Readonly<{ heading: string; body: string }>[];
  stops: readonly string[];
}>;
export type DraftPreviewResult =
  | Readonly<{ status: "ready"; preview: DraftPreview }>
  | Readonly<{ status: "expired" | "unavailable" }>;

/**
 * Loads one signed draft preview (#535). The app never decodes, stores or logs
 * the token: the server verifies it. The draft stays outside the public content
 * cache, and no session cookie is sent.
 */
export async function loadDraftPreview(
  token: string,
  { signal, origin = getConfiguredApiOrigin(), fetchImpl = fetch }: Readonly<{ signal?: AbortSignal; origin?: string; fetchImpl?: typeof fetch }> = {},
): Promise<DraftPreviewResult> {
  try {
    const response = await fetchImpl(new URL("/api/preview", origin), {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      cache: "no-store",
      credentials: "omit",
      signal,
    });
    if (response.status === 400 || response.status === 410) return { status: "expired" };
    if (!response.ok) return { status: "unavailable" };
    const preview = parseDraftPreview(await response.json());
    return preview ? { status: "ready", preview } : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

function parseDraftPreview(value: unknown): DraftPreview | null {
  const raw = (value as { preview?: Record<string, unknown> } | null)?.preview;
  const kind = DRAFT_PREVIEW_KINDS.find((candidate) => candidate === raw?.kind);
  const title = text(raw?.title);
  if (!raw || !kind || !title) return null;
  return {
    kind,
    cityName: text(raw.cityName),
    title,
    shortDescription: text(raw.shortDescription),
    sections: (Array.isArray(raw.sections) ? raw.sections : []).flatMap((section) => {
      const heading = text(section?.heading), body = text(section?.body);
      return heading && body ? [{ heading, body }] : [];
    }),
    stops: (Array.isArray(raw.stops) ? raw.stops : []).filter((stop): stop is string => text(stop) !== null),
  };
}
