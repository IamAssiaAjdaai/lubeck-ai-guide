import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { QrCodeDetails } from "@/components/partner/QrCodeDetails";

describe("QrCodeDetails", () => {
  it("offers the code as a printable file, and nothing for unpublished content", () => {
    const { container, rerender } = render(<QrCodeDetails
      code={{ url: "https://getcitywalk.com/open/lubeck/x?intent=place", svg: "<svg/>", fileName: "citywalk-lubeck-x.svg" }}
      kind="place"
      name="Museum"
    />);
    expect(container.textContent).toContain("listen right away");
    const download = screen.getByText("Download for print");
    expect(download.getAttribute("download")).toBe("citywalk-lubeck-x.svg");
    expect(download.getAttribute("href")).toBe("data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E");
    expect(screen.getByAltText("QR code that opens Museum in the CITYWALK app")).not.toBeNull();
    rerender(<QrCodeDetails code={undefined} kind="tour" name="Museum" />);
    expect(container.innerHTML).toBe("");
  });
});
