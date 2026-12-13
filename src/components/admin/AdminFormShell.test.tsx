import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminFormShell } from "@/components/admin/AdminContentForms";
import { TourStopEditor } from "@/components/admin/TourStopEditor";

const action = vi.fn(async () => undefined);
afterEach(cleanup);

describe("Admin form shell (#512)", () => {
  it("renders a read-only view with no submit for roles without manage", () => {
    render(<AdminFormShell action={action} readOnly readOnlyReason="Reviewers do not edit places." submitLabel="Save & continue"><input aria-label="Name" name="name" /></AdminFormShell>);
    expect(screen.getByLabelText("Name")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save & continue" })).not.toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Read only. Reviewers do not edit places.");
    expect(document.querySelector("form")).toBeNull();
  });

  it("keeps the save button in a bar that reports unsaved changes", () => {
    render(<AdminFormShell action={action} submitLabel="Save city"><input aria-label="Name" name="name" /></AdminFormShell>);
    expect(screen.getByRole("status")).toHaveTextContent("No unsaved changes.");
    fireEvent.input(screen.getByLabelText("Name"), { target: { value: "Lübeck" } });
    expect(screen.getByRole("status")).toHaveTextContent("You have unsaved changes.");
    expect(screen.getByRole("button", { name: "Save city" })).toBeEnabled();
  });

  it("warns before leaving with unsaved changes", () => {
    render(<AdminFormShell action={action} submitLabel="Save"><input aria-label="Name" name="name" /></AdminFormShell>);
    fireEvent.input(screen.getByLabelText("Name"), { target: { value: "x" } });
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});

describe("tour stop editor (#512)", () => {
  it("does not render a literal \\n", () => {
    const { container } = render(<TourStopEditor initialStopIds={[]} places={[{ id: 1, cityId: 1, name: "Holstentor" }]} />);
    expect(container.textContent).not.toContain("\\n");
  });
});
