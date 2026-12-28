import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/blog/publicBlog.server", () => ({ listPublishedPosts: async () => [] }));

import sitemap from "@/app/sitemap";
import { isPublicWebPath } from "@/lib/webSurface";

describe("sitemap", () => {
  it("only lists URLs the mobile-only web surface actually serves", async () => {
    for (const route of await sitemap()) {
      const path = new URL(route.url).pathname;
      expect(isPublicWebPath(path), path).toBe(true);
    }
  });
});
