/**
 * Pre-publish checklist (#513). Pure: the server loads the inputs and
 * enforces the required items when a draft is submitted for review; the
 * page shows the same result so editors see blockers before they ask.
 */
export type ChecklistItem = Readonly<{
  id: string;
  label: string;
  ok: boolean;
  required: boolean;
  /** What is missing, in plain words; empty when ok. */
  detail: string;
  /** In-page anchor of the section that fixes it. */
  anchor: string;
}>;

export type Checklist = Readonly<{ items: readonly ChecklistItem[]; blocking: readonly ChecklistItem[] }>;

export const MIN_SHORT_DESCRIPTION = 40;
export const MIN_PLACE_DESCRIPTION = 150;
export const MIN_TOUR_DESCRIPTION = 100;
export const MIN_IMAGE_WIDTH = 1600;
export const MIN_IMAGE_HEIGHT = 1200;

export type ChecklistImage = Readonly<{
  approved: boolean;
  rightsVerified: boolean;
  width: number | null;
  height: number | null;
  filename: string;
}>;

const len = (value: string | null | undefined) => value?.trim().length ?? 0;

function finish(items: ChecklistItem[]): Checklist {
  return { items, blocking: items.filter(({ ok, required }) => required && !ok) };
}

function imageShapeItem(images: readonly ChecklistImage[]): ChecklistItem {
  const approved = images.filter(({ approved }) => approved);
  const good = approved.find(({ width, height }) =>
    width !== null && height !== null && width > height && width / height >= 1.25 && width / height <= 1.5 &&
    width >= MIN_IMAGE_WIDTH && height >= MIN_IMAGE_HEIGHT);
  const unknown = approved.some(({ width, height }) => width === null || height === null);
  return {
    id: "image-shape",
    label: `Landscape image, about 4:3, at least ${MIN_IMAGE_WIDTH}×${MIN_IMAGE_HEIGHT}`,
    ok: Boolean(good),
    required: false,
    detail: good ? "" : approved.length === 0 ? "No approved image yet." : unknown ? "Image size is not known for every image; check it on the media page." : "No approved image has this shape and size.",
    anchor: "#media",
  };
}

export function placeChecklist(input: Readonly<{
  localizations: readonly Readonly<{ locale: string; name: string; shortDescription: string | null; description: string | null }>[];
  sourceCount: number;
  images: readonly ChecklistImage[];
}>): Checklist {
  const shortText = input.localizations.filter((l) => !l.name.trim() || len(l.shortDescription) < MIN_SHORT_DESCRIPTION).map(({ locale }) => locale.toUpperCase());
  const hasLong = input.localizations.some(({ description }) => len(description) >= MIN_PLACE_DESCRIPTION);
  const approvedImages = input.images.filter(({ approved }) => approved);
  const unverified = input.images.filter(({ rightsVerified }) => !rightsVerified).map(({ filename }) => filename);
  return finish([
    {
      id: "text",
      label: `Name and short description (${MIN_SHORT_DESCRIPTION}+ characters) in every language`,
      ok: input.localizations.length > 0 && shortText.length === 0,
      required: true,
      detail: input.localizations.length === 0 ? "No text yet." : shortText.length ? `Too short or missing in ${shortText.join(", ")}.` : "",
      anchor: "#content",
    },
    {
      id: "description",
      label: `A full description (${MIN_PLACE_DESCRIPTION}+ characters) in at least one language`,
      ok: hasLong,
      required: true,
      detail: hasLong ? "" : "Add the description travelers read on the place page.",
      anchor: "#content",
    },
    {
      id: "image",
      label: "At least one approved image",
      ok: approvedImages.length > 0,
      required: true,
      detail: approvedImages.length ? "" : input.images.length ? "Images are attached but none is approved yet." : "Attach an image in Media attachments.",
      anchor: "#media",
    },
    {
      id: "image-rights",
      label: "Author, credit and licence verified on every image",
      ok: input.images.length > 0 && unverified.length === 0,
      required: true,
      detail: input.images.length === 0 ? "No image yet." : unverified.length ? `Rights not verified: ${unverified.join(", ")}.` : "",
      anchor: "#media",
    },
    {
      id: "source",
      label: "A source for the factual text",
      ok: input.sourceCount > 0,
      required: true,
      detail: input.sourceCount ? "" : "Link at least one source.",
      anchor: "#references",
    },
    imageShapeItem(input.images),
  ]);
}

export function tourChecklist(input: Readonly<{
  localizations: readonly Readonly<{ locale: string; title: string; description: string | null; shortDescription: string | null }>[];
  stopCount: number;
  images: readonly ChecklistImage[];
}>): Checklist {
  const hasText = input.localizations.some(({ title, description, shortDescription }) =>
    title.trim() && Math.max(len(description), len(shortDescription)) >= MIN_TOUR_DESCRIPTION);
  return finish([
    {
      id: "text",
      label: `Title and description (${MIN_TOUR_DESCRIPTION}+ characters) in at least one language`,
      ok: hasText,
      required: true,
      detail: hasText ? "" : "Describe what travelers will see on this walk.",
      anchor: "#basics",
    },
    {
      id: "stops",
      label: "At least 2 stops",
      ok: input.stopCount >= 2,
      required: true,
      detail: input.stopCount >= 2 ? "" : `${input.stopCount} stop${input.stopCount === 1 ? "" : "s"} so far.`,
      anchor: "#stops",
    },
    {
      id: "image",
      label: "An approved image with verified rights",
      ok: input.images.some(({ approved, rightsVerified }) => approved && rightsVerified),
      required: false,
      detail: input.images.some(({ approved, rightsVerified }) => approved && rightsVerified) ? "" : "Recommended for the walk card.",
      anchor: "#media",
    },
  ]);
}

export function checklistErrorMessage(checklist: Checklist): string {
  return `Fix the publishing checklist first: ${checklist.blocking.map(({ label }) => label).join("; ")}.`;
}
