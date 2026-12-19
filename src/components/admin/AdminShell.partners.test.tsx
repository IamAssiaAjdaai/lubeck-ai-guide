import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin/partners", useRouter: () => ({}) }));

import { AdminShell } from "@/components/admin/AdminShell";

it("lists Partners in the sidebar (#487)", () => {
  render(
    <AdminShell
      context={{
        user: { id: "u", email: "qa@example.test", name: "QA" },
        staff: { membershipId: 1, userId: "u", role: "content_editor", active: true, globalAccess: true, cityIds: [] },
      }}
      reviewCount={null}
    >
      <p>Content</p>
    </AdminShell>,
  );
  const links = screen.getAllByRole("link", { name: "Partners" });
  expect(links[0].getAttribute("href")).toBe("/admin/partners");
});
