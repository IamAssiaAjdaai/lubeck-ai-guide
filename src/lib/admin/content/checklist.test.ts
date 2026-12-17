import { describe, expect, it } from "vitest";

import { checklistErrorMessage, placeChecklist, tourChecklist, type ChecklistImage } from "@/lib/admin/content/checklist";

const long = (n: number) => "x".repeat(n);
const goodImage: ChecklistImage = { approved: true, rightsVerified: true, width: 2000, height: 1500, filename: "a.jpg" };
const goodPlace = {
  localizations: [{ locale: "en", name: "Holstentor", shortDescription: long(40), description: long(150) }],
  sourceCount: 1,
  images: [goodImage],
};

describe("placeChecklist", () => {
  it("passes a complete place", () => {
    const checklist = placeChecklist(goodPlace);
    expect(checklist.blocking).toEqual([]);
    expect(checklist.items.every(({ ok }) => ok)).toBe(true);
  });

  it("blocks on missing text, image, rights and source", () => {
    const checklist = placeChecklist({ localizations: [], sourceCount: 0, images: [] });
    expect(checklist.blocking.map(({ id }) => id)).toEqual(["text", "description", "image", "image-rights", "source"]);
  });

  it("names the languages whose short text is too short", () => {
    const checklist = placeChecklist({ ...goodPlace, localizations: [...goodPlace.localizations, { locale: "de", name: "Holstentor", shortDescription: "kurz", description: null }] });
    expect(checklist.blocking.map(({ id }) => id)).toEqual(["text"]);
    expect(checklist.blocking[0]?.detail).toBe("Too short or missing in DE.");
  });

  it("blocks when any attached image lacks verified rights, and names it", () => {
    const checklist = placeChecklist({ ...goodPlace, images: [goodImage, { ...goodImage, rightsVerified: false, filename: "b.jpg" }] });
    expect(checklist.blocking.map(({ id }) => id)).toEqual(["image-rights"]);
    expect(checklist.blocking[0]?.detail).toContain("b.jpg");
  });

  it("treats image shape as a recommendation, not a blocker", () => {
    const checklist = placeChecklist({ ...goodPlace, images: [{ ...goodImage, width: 800, height: 1200 }] });
    const shape = checklist.items.find(({ id }) => id === "image-shape");
    expect(shape).toMatchObject({ ok: false, required: false });
    expect(checklist.blocking).toEqual([]);
  });

  it("explains unknown image sizes", () => {
    const shape = placeChecklist({ ...goodPlace, images: [{ ...goodImage, width: null, height: null }] }).items.find(({ id }) => id === "image-shape");
    expect(shape?.detail).toMatch(/not known/);
  });
});

describe("tourChecklist", () => {
  it("requires text and two stops, recommends an image", () => {
    const empty = tourChecklist({ localizations: [], stopCount: 1, images: [] });
    expect(empty.blocking.map(({ id }) => id)).toEqual(["text", "stops"]);
    expect(empty.items.find(({ id }) => id === "image")?.required).toBe(false);
    const ok = tourChecklist({ localizations: [{ locale: "en", title: "Old town", shortDescription: null, description: long(100) }], stopCount: 2, images: [] });
    expect(ok.blocking).toEqual([]);
  });
});

describe("checklistErrorMessage", () => {
  it("lists the blocking items", () => {
    expect(checklistErrorMessage(tourChecklist({ localizations: [], stopCount: 0, images: [] }))).toMatch(/^Fix the publishing checklist first: Title and description .*; At least 2 stops\.$/);
  });
});
