import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { TourStopEditor } from "@/components/admin/TourStopEditor";

afterEach(cleanup);

const places = [
  { id: 1, cityId: 7, name: "First place" },
  { id: 2, cityId: 7, name: "Second place" },
];

describe("TourStopEditor", () => {
  it("adds, reorders, and removes deterministic stop IDs", async () => {
    const user = userEvent.setup();
    render(<TourStopEditor initialStopIds={[1]} places={places} />);
    const hiddenInput = document.querySelector(
      'input[name="stopPlaceIds"]',
    );

    await user.type(screen.getByRole("searchbox", { name: "Find a place to add" }), "second");
    expect(screen.queryByRole("button", { name: "Add First place" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add Second place" }));
    expect(hiddenInput).toHaveValue("1\n2");

    await user.click(screen.getByRole("button", { name: "Move stop 2 up" }));
    expect(hiddenInput).toHaveValue("2\n1");

    await user.click(screen.getByRole("button", { name: "Remove stop 1" }));
    expect(hiddenInput).toHaveValue("1");
  });

  it("adds the first match on Enter and shows estimates, map and unpublished warning", async () => {
    const user = userEvent.setup();
    render(<TourStopEditor initialStopIds={[1]} places={[
      { id: 1, cityId: 7, name: "Holstentor", lat: 53.8661, lng: 10.6797, visitMinutes: 20, published: true },
      { id: 2, cityId: 7, name: "Günter Grass-Haus", lat: 53.8712, lng: 10.6858, visitMinutes: 30, published: false },
    ]} />);
    await user.type(screen.getByRole("searchbox", { name: "Find a place to add" }), "gunter{Enter}");
    expect(document.querySelector('input[name="stopPlaceIds"]')).toHaveValue("1\n2");
    expect(screen.getByRole("img", { name: "Map preview of 2 stops in order" })).toBeInTheDocument();
    expect(screen.getByText("With visits").nextSibling?.textContent).toMatch(/^\d+ min$/);
    expect(screen.getByRole("status")).toHaveTextContent("1 stop is not published");
    expect(screen.getByText(/Günter Grass-Haus added as stop 2/)).toBeInTheDocument();
  });
});
