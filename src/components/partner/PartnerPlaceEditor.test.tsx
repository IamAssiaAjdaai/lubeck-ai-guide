// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { checklist, PartnerPlaceEditor } from "@/components/partner/PartnerPlaceEditor";

afterEach(cleanup);
const initial = { address: "", admissionPrice: "", category: "see", description: "", durationMinutes: "", environment: "indoor", name: "", openingHours: "", openingHoursNote: "", phone: "", pricing: "paid", shortDescription: "", story: "", website: "" };

function editor(extra: Record<string, unknown> = {}) {
  return render(<PartnerPlaceEditor action={vi.fn()} initial={initial} partnerName="Assixa" {...extra}>
    <input aria-label="Name" name="name" />
    <textarea aria-label="Short" name="shortDescription" />
    <input aria-label="Minutes" name="durationMinutes" />
    <textarea aria-label="Full" name="description" />
    <textarea aria-label="Story" name="story" />
    <input aria-label="Address" name="address" />
    <select aria-label="Pricing" name="pricing"><option value="paid">Paid</option></select>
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

  it("shows the full page: overview from the full description, then story and practical details", () => {
    editor();
    fireEvent.click(screen.getByRole("button", { name: "Full page" }));
    expect(screen.getByTestId("place-page-preview").textContent).toContain("The full description appears here.");
    fireEvent.input(screen.getByLabelText("Short"), { target: { value: "Short text for the card" } });
    expect(screen.getByTestId("place-page-preview").textContent).toContain("Short text for the card");
    fireEvent.input(screen.getByLabelText("Full"), { target: { value: "Long text for the page" } });
    fireEvent.input(screen.getByLabelText("Story"), { target: { value: "Our story" } });
    fireEvent.input(screen.getByLabelText("Address"), { target: { value: "Harbour 1" } });
    const page = screen.getByTestId("place-page-preview").textContent;
    expect(page).toContain("Long text for the page");
    expect(page).not.toContain("Short text for the card");
    expect(page).toContain("Our story");
    expect(page).toContain("Harbour 1");
  });
});
