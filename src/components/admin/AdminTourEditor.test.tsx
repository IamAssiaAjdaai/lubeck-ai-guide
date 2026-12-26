// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AdminTourEditor } from "@/components/admin/AdminTourEditor";

afterEach(cleanup);

const initial = { access: "free", description: "", estimatedDurationMinutes: "60", shortDescription: "", stopIds: ["1"], title: "Old walk" };
const names = { "1": "Holstentor", "2": "Marienkirche" };

function editor(saveAndPublishAction?: () => Promise<void>) {
  return render(<AdminTourEditor action={async () => undefined} initial={initial} placeNames={names} saveAndPublishAction={saveAndPublishAction}>
    <input aria-label="Title" defaultValue="Old walk" name="title" />
    <textarea aria-label="Description" name="description" />
    <input data-testid="stops" name="stopPlaceIds" type="hidden" value="1" />
  </AdminTourEditor>);
}

describe("AdminTourEditor", () => {
  it("updates the preview while typing", () => {
    editor();
    fireEvent.input(screen.getByLabelText("Title"), { target: { value: "New walk" } });
    fireEvent.input(screen.getByLabelText("Description"), { target: { value: "A lovely loop" } });
    const text = screen.getByTestId("tour-preview").textContent;
    expect(text).toContain("New walk");
    expect(text).toContain("A lovely loop");
    expect(text).toContain("Holstentor");
    expect(screen.getByRole("status").textContent).toContain("unsaved");
  });

  it("follows the stop list when it changes without a typing event", async () => {
    editor();
    act(() => { screen.getByTestId("stops").setAttribute("value", "1\n2"); });
    await waitFor(() => expect(screen.getByTestId("tour-preview").textContent).toContain("Marienkirche"));
    expect(screen.getByTestId("tour-preview").textContent).toContain("2 stops");
  });

  it("offers Save and publish only when allowed", () => {
    editor();
    expect(screen.queryByRole("button", { name: "Save and publish" })).toBeNull();
    cleanup();
    editor(async () => undefined);
    expect(screen.getByRole("button", { name: "Save and publish" })).toBeTruthy();
  });
});
