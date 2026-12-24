import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/admin/(protected)/content-actions", () => ({ changePublicationAction: vi.fn() }));

import { ContentList } from "@/components/admin/AdminListUi";
import { ContentRowActions } from "@/components/admin/ContentRowActions";

afterEach(cleanup);

const now = new Date("2026-12-13T12:00:00Z");
const row = (patch = {}) => ({
  key: 1, href: "/admin/places/1", title: "Holstentor", status: "published",
  cells: ["See", "2/3", "3/3"], updatedAt: new Date("2026-12-13T11:48:00Z"), actions: <button type="button">Edit</button>, ...patch,
});

describe("ContentList", () => {
  it("renders a captioned table with a text status badge and relative time", () => {
    render(<ContentList caption="Places" columns={["Category", "Languages", "Ready"]} now={now} rows={[row()]} />);
    const table = screen.getByRole("table", { name: "Places" });
    expect(within(table).getByRole("columnheader", { name: "Languages" })).toBeInTheDocument();
    expect(within(table).getByRole("rowheader", { name: /Holstentor/ })).toBeInTheDocument();
    expect(within(table).getByText("Published")).toBeInTheDocument();
    expect(within(table).getByText("12 min ago")).toBeInTheDocument();
  });

  it("also renders a phone card per row with the same status text", () => {
    render(<ContentList caption="Places" columns={["Category"]} now={now} rows={[row({ status: "archived", cells: ["See"] })]} />);
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(1);
    expect(within(cards[0]!).getByText("Archived")).toBeInTheDocument();
  });
});

describe("ContentRowActions", () => {
  it("offers Edit, Preview and Archive with accessible names when allowed", () => {
    render(<ContentRowActions canArchive canEdit entity="place" href="/admin/places/1" id={1} previewHref="/admin/preview/places/1" title="Holstentor" />);
    expect(screen.getByRole("link", { name: "Edit Holstentor" })).toHaveAttribute("href", "/admin/places/1");
    expect(screen.getByRole("link", { name: "Preview Holstentor as a traveler" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Archive Holstentor/ })).toBeInTheDocument();
  });

  it("shows only Open for read-only roles and never a delete action", () => {
    render(<ContentRowActions canArchive={false} canEdit={false} entity="tour" href="/admin/tours/2" id={2} title="Old town" />);
    expect(screen.getByRole("link", { name: "Open Old town" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/delete/i)).not.toBeInTheDocument();
  });
});
