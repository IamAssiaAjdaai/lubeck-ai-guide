// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AdminSteps } from "@/components/admin/AdminSteps";

afterEach(() => { cleanup(); window.location.hash = ""; });

const steps = [{ id: "basics", label: "Basics", hashes: ["content"] }, { id: "visit", label: "Visit" }, { id: "media", label: "Media" }] as const;

function page() {
  return render(<AdminSteps steps={steps}>
    <form data-step="basics visit"><input data-step="basics" name="a" /><input data-step="visit" name="b" required /></form>
    <section data-step="media">Media panel</section>
  </AdminSteps>);
}

const shown = (element: Element) => (element as HTMLElement).style.display !== "none";

describe("AdminSteps", () => {
  it("shows only the active step and keeps hidden fields in the form", () => {
    const { container } = page();
    expect(shown(container.querySelector('[name="a"]')!)).toBe(true);
    expect(shown(container.querySelector('[name="b"]')!)).toBe(false);
    expect(shown(screen.getByText("Media panel"))).toBe(false);
    expect(container.querySelector('[name="b"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Media/ }));
    expect(shown(screen.getByText("Media panel"))).toBe(true);
    expect(shown(container.querySelector("form")!)).toBe(false);
  });

  it("opens the step of a field that fails validation, and follows a legacy hash", async () => {
    const { container } = page();
    fireEvent(container.querySelector('[name="b"]')!, new Event("invalid", { bubbles: false, cancelable: true }));
    expect(shown(container.querySelector('[name="b"]')!)).toBe(true);
    cleanup();
    window.location.hash = "#media";
    page();
    await waitFor(() => expect(shown(screen.getByText("Media panel"))).toBe(true));
  });
});
