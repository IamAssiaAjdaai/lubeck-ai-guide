import type { Metadata } from "next";
import { connection } from "next/server";

import { BlogIndexPage } from "@/components/blog/BlogPages";
import { blogUrl } from "@/lib/blog/blog";
import { listPublishedPosts } from "@/lib/blog/publicBlog.server";

export const metadata: Metadata = {
  title: "CITYWALK Blog",
  description: 'Reisetipps und Stadtgeschichten von CITYWALK.',
  alternates: { canonical: blogUrl("de"), types: { "application/rss+xml": blogUrl("de") + "/feed.xml" } },
  robots: { index: true, follow: true },
};

export default async function BlogPage() {
  await connection();
  return <BlogIndexPage locale="de" posts={await listPublishedPosts("de")} />;
}
