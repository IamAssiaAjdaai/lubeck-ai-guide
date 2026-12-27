import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/admin/authorization.server", () => ({ requireAdminCapability: vi.fn() }));

import { BLOG_STATUSES } from "@/lib/blog/blog";
import { BlogAdminError, parseBlogEditorForm } from "./service.server";
import { getBlogTransitionCapability, nextBlogStatuses } from "./workflow";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const valid = { slug: "one-day-in-luebeck", locale: "en", title: "One day", summary: "Short", body: "Text" };

describe("blog workflow", () => {
  it("only editors send for review, only publishers go live", () => {
    expect(getBlogTransitionCapability("draft", "in_review")).toBe("marketing:manage");
    expect(getBlogTransitionCapability("in_review", "published")).toBe("publishing:publish");
    expect(getBlogTransitionCapability("in_review", "draft")).toBe("publishing:review");
  });

  it("never allows a draft to be published directly", () => {
    expect(getBlogTransitionCapability("draft", "published")).toBeNull();
    expect(nextBlogStatuses("draft")).not.toContain("published");
  });

  it("every allowed step needs a capability and never loops", () => {
    for (const from of BLOG_STATUSES) for (const to of nextBlogStatuses(from)) {
      expect(to).not.toBe(from);
      expect(getBlogTransitionCapability(from, to)).toBeTruthy();
    }
  });
});

describe("parseBlogEditorForm", () => {
  it("accepts a valid post and trims", () => {
    expect(parseBlogEditorForm(form({ ...valid, title: "  One day " })).title).toBe("One day");
  });
  it("rejects a bad slug, language or empty text", () => {
    expect(() => parseBlogEditorForm(form({ ...valid, slug: "Bad_Slug" }))).toThrow(BlogAdminError);
    expect(() => parseBlogEditorForm(form({ ...valid, locale: "fr" }))).toThrow(BlogAdminError);
    expect(() => parseBlogEditorForm(form({ ...valid, body: "  " }))).toThrow(BlogAdminError);
  });
});
