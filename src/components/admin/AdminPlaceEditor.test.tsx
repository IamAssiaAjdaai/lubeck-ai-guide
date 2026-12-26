// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AdminPlaceEditor } from "@/components/admin/AdminPlaceEditor";

afterEach(cleanup);

const initial = { address: "", admissionPrice: "", category: "see", description: "", durationMinutes: "30", environment: "outdoor", name: "Old name", openingHours: "", openingHoursNote: "", phone: "", pricing: "free", shortDescription: "", story: "", website: "" };

function editor(saveAndPublishAction?: () => Promise<void>) {
  return render(<AdminPlaceEditor action={async () => undefined} initial={initial} saveAndPublishAction={saveAndPublishAction}>
    <input aria-label="Name" defaultValue="Old name" name="name" />
    <textarea aria-label="Story" name="story" />
  </AdminPlaceEditor>);
}

describe("AdminPlaceEditor", () => {
  it("updates the preview while typing and marks unsaved changes", () => {
    editor();
    expect(screen.getByTestId("place-page-preview").textContent).toContain("Old name");
    fireEvent.input(screen.getByLabelText("Name"), { target: { value: "New name" } });
    fireEvent.input(screen.getByLabelText("Story"), { target: { value: "A short story" } });
    const page = screen.getByTestId("place-page-preview").textContent;
    expect(page).toContain("New name");
    expect(page).toContain("A short story");
    expect(screen.getByRole("status").textContent).toContain("unsaved");
  });

  it("always offers Save and offers Save and publish only when allowed", () => {
    editor();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save and publish" })).toBeNull();
    cleanup();
    editor(async () => undefined);
    expect(screen.getByRole("button", { name: "Save and publish" })).toBeTruthy();
  });
});
