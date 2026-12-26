// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { checklist, PartnerPlaceEditor } from "@/components/partner/PartnerPlaceEditor";

afterEach(cleanup);
const initial = { category: "see", durationMinutes: "", environment: "indoor", name: "", shortDescription: "" };

function editor(extra: Record<string, unknown> = {}) {
  return render(<PartnerPlaceEditor action={vi.fn()} initial={initial} partnerName="Assixa" {...extra}>
    <input aria-label="Name" name="name" />
    <textarea aria-label="Short" name="shortDescription" />
    <input aria-label="Minutes" name="durationMinutes" />
    <select aria-label="Category" name="category"><option value="see">See</option><option value="eat">Eat</option></select>
    <select aria-label="Environment" name="environment"><option value="indoor">Indoor</option></select>
  </PartnerPlaceEditor>);
}

describe("partner place editor", () => {
  it("shows what the partner types in the preview as they type", () => {
    editor();
    expect(screen.getByTestId("place-preview").textContent).toContain("Place name");
    fireEvent.input(screen.getByLabelText("Name"), { target: { value: "Harbour gallery" } });
    fireEvent.input(screen.getByLabelText("Minutes"), { target: { value: "45" } });
    const preview = screen.getByTestId("place-preview").textContent;
    expect(preview).toContain("Harbour gallery");
    expect(preview).toContain("45 min");
    expect(preview).toContain("By Assixa");
  });

  it("lists what is still missing and ticks items as they are filled", () => {
    editor();
    expect(screen.getByTestId("place-checklist").textContent).toContain("Missing: Name");
    fireEvent.input(screen.getByLabelText("Name"), { target: { value: "Harbour gallery" } });
    expect(screen.getByTestId("place-checklist").textContent).toContain("Done: Name");
    expect(checklist({ ...initial, shortDescription: "too short" }, false)[1]?.done).toBe(false);
    expect(screen.getByTestId("place-checklist").textContent).toContain("Recommended: A photo with its credit");
  });

  it("offers one save-and-send button only while the place can still be sent", () => {
    editor();
    expect(screen.queryByText("Save and send to CITYWALK")).toBeNull();
    cleanup();
    editor({ saveAndSendAction: vi.fn() });
    expect(screen.getByText("Save and send to CITYWALK")).toBeTruthy();
    expect(screen.getByText("Save")).toBeTruthy();
  });

  it("switches between edit and preview on a phone", () => {
    editor();
    const preview = screen.getByRole("button", { name: "Preview" });
    fireEvent.click(preview);
    expect(preview.getAttribute("aria-pressed")).toBe("true");
  });
});
