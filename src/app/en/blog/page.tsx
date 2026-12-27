import type { Metadata } from "next";
import { connection } from "next/server";

import { BlogIndexPage } from "@/components/blog/BlogPages";
import { blogUrl } from "@/lib/blog/blog";
import { listPublishedPosts } from "@/lib/blog/publicBlog.server";

export const metadata: Metadata = {
  title: "CITYWALK Blog",
  description: 'Travel tips and city stories from CITYWALK.',
  alternates: { canonical: blogUrl("en"), types: { "application/rss+xml": blogUrl("en") + "/feed.xml" } },
  robots: { index: true, follow: true },
};

export default async function BlogPage() {
  await connection();
  return <BlogIndexPage locale="en" posts={await listPublishedPosts("en")} />;
}
