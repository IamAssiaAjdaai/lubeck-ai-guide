import { connection } from "next/server";

import { buildBlogFeed } from "@/lib/blog/blog";
import { listPublishedPosts } from "@/lib/blog/publicBlog.server";

export async function GET() {
  await connection();
  const xml = buildBlogFeed("de", await listPublishedPosts("de"));
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
