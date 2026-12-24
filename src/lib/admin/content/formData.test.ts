import { describe, expect, it } from "vitest";

import {
  cityInputFromFormData,
  placeInputFromFormData,
  tourInputFromFormData,
} from "@/lib/admin/content/formData";

function validPlaceFormData() {
  const data = new FormData();
  const fields = {
    cityId: "7",
    slug: "test-place",
    category: "see",
    latitude: "53.86",
    longitude: "10.68",
    durationMinutes: "20",
    environment: "outdoor",
    pricing: "unknown",
    status: "",
    statusVerifiedAt: "",
    visitNoteVerifiedAt: "",
    visitNoteValidUntil: "",
    image: "",
    tagSlugs: "history, history, hidden-gem",
    publicationStatus: "draft",
    locale: "en",
    name: "Test place",
    shortDescription: "An authored description.",
    description: "",
    story: "",
    visitNotes: "",
    facts: "Period | Medieval",
  };
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("CMS form payload parsing", () => {
  it("reads who can use a walk", () => {
    const read = (access?: string) => {
      const data = new FormData();
      for (const [name, value] of Object.entries({ cityId: "7", slug: "walk", publicationStatus: "draft", locale: "en", title: "Walk", shortDescription: "", description: "", estimatedDurationMinutes: "", stopPlaceIds: "1 2" })) data.set(name, value);
      if (access !== undefined) data.set("access", access);
      return tourInputFromFormData(data).requiresCityPass;
    };
    expect([read("city_pass"), read("free"), read()]).toEqual([true, false, undefined]);
    expect(() => read("premium")).toThrow("Choose who can use this walk.");
  });

  it("keeps the full traveler-facing city introduction", () => {
    const formData = new FormData();
    for (const [name, value] of Object.entries({
      slug: "test-city",
      countryCode: "DE",
      timezone: "Europe/Berlin",
      publicationStatus: "draft",
      locale: "en",
      name: "Test City",
      shortDescription: "A short city summary.",
      description: "A fuller traveler-facing city introduction.",
    })) formData.set(name, value);

    expect(cityInputFromFormData(formData)).toMatchObject({
      countryCode: "DE",
      timezone: "Europe/Berlin",
      localizations: [{
        description: "A fuller traveler-facing city introduction.",
      }],
    });
  });
  it("maps only supported content fields and ignores client actor or role claims", () => {
    const formData = validPlaceFormData();
    formData.set("actorId", "attacker-controlled-user");
    formData.set("role", "super_admin");
    formData.set("cityIds", "7,8,9");

    const input = placeInputFromFormData(formData);

    expect(input).not.toHaveProperty("actorId");
    expect(input).not.toHaveProperty("role");
    expect(input).not.toHaveProperty("cityIds");
    expect(input.cityId).toBe(7);
  });

  it("distinguishes an omitted narration field from clearing it", () => {
    const formData = validPlaceFormData();
    expect(placeInputFromFormData(formData).localizations[0]?.narrationScript).toBeUndefined();
    formData.set("narrationScript", "  ");
    expect(placeInputFromFormData(formData).localizations[0]?.narrationScript).toBeNull();
    formData.set("narrationScript", "Open with the gate.\n\nPause at the arch.");
    expect(placeInputFromFormData(formData).localizations[0]?.narrationScript)
      .toBe("Open with the gate.\n\nPause at the arch.");
  });

  it("keeps fact content structured for server validation", () => {
    expect(placeInputFromFormData(validPlaceFormData()).localizations[0]?.facts)
      .toEqual([{ label: "Period ", value: " Medieval" }]);
  });
});
