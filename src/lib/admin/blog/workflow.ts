import type { AdminCapability } from "@/lib/admin/permissions";
import type { BlogStatus } from "@/lib/blog/blog";

/**
 * Who may move a blog post between states (#645). Writing needs
 * marketing:manage, a second person reviews, only publishers go live.
 * Every check runs on the server; the buttons in the UI are a convenience.
 */
const TRANSITIONS: Readonly<Record<BlogStatus, Partial<Record<BlogStatus, AdminCapability>>>> = {
  draft: { in_review: "marketing:manage", archived: "publishing:publish" },
  in_review: { draft: "publishing:review", published: "publishing:publish", archived: "publishing:publish" },
  published: { archived: "publishing:publish" },
  archived: { draft: "publishing:publish" },
};

export function getBlogTransitionCapability(from: BlogStatus, to: BlogStatus): AdminCapability | null {
  return TRANSITIONS[from][to] ?? null;
}

export function nextBlogStatuses(from: BlogStatus): readonly BlogStatus[] {
  return Object.keys(TRANSITIONS[from]) as BlogStatus[];
}

export const BLOG_STATUS_LABELS: Readonly<Record<BlogStatus, string>> = {
  draft: "Draft",
  in_review: "In review",
  published: "Published",
  archived: "Archived",
};

export const BLOG_TRANSITION_LABELS: Readonly<Record<BlogStatus, string>> = {
  draft: "Back to draft",
  in_review: "Send for review",
  published: "Publish",
  archived: "Archive",
};
