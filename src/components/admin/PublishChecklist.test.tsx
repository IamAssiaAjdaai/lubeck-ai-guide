import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PublishChecklist } from "@/components/admin/PublishChecklist";
import { placeChecklist } from "@/lib/admin/content/checklist";

afterEach(cleanup);

describe("PublishChecklist", () => {
  it("lists blocking items with links to the section that fixes them", () => {
    render(<PublishChecklist checklist={placeChecklist({ localizations: [], sourceCount: 0, images: [] })} entity="place" />);
    expect(screen.getByText("5 to fix before review")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Fix A source for the factual text" })).toHaveAttribute("href", "#references");
    expect(screen.getAllByText(/required, not done/)).toHaveLength(5);
  });

  it("says ready when nothing blocks", () => {
    const long = "x".repeat(200);
    render(<PublishChecklist checklist={placeChecklist({
      localizations: [{ locale: "en", name: "Holstentor", shortDescription: long, description: long }],
      sourceCount: 1,
      images: [{ approved: true, rightsVerified: true, width: 2000, height: 1500, filename: "a.jpg" }],
    })} entity="place" />);
    expect(screen.getByText("Ready for review")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
