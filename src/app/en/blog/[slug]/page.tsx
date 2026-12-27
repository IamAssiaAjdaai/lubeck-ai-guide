import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { BlogArticlePage } from "@/components/blog/BlogPages";
import { blogUrl, isBlogSlug } from "@/lib/blog/blog";
import { getPublishedPost } from "@/lib/blog/publicBlog.server";

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

async function load(slug: string) {
  if (!isBlogSlug(slug)) return undefined;
  await connection();
  return getPublishedPost("en", slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await load((await params).slug);
  if (!post) return { robots: { index: false, follow: false } };
  const languages = Object.fromEntries([post, ...post.alternates].map((version) => [version.locale, blogUrl(version.locale, version.slug)]));
  return {
    title: `${post.title} | CITYWALK`,
    description: post.summary,
    alternates: { canonical: blogUrl(post.locale, post.slug), languages },
    openGraph: { type: "article", ...(post.cover ? { images: [{ url: post.cover.path, alt: post.cover.alt }] } : {}), title: post.title, description: post.summary, url: blogUrl(post.locale, post.slug), publishedTime: post.publishedAt.toISOString(), locale: post.locale },
    robots: { index: true, follow: true },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const post = await load((await params).slug);
  if (!post) notFound();
  return <BlogArticlePage post={post} />;
}
