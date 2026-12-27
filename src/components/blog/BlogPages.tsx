import Link from "next/link";

import { PublicInfoLayout } from "@/components/legal/PublicInfoLayout";
import { articleJsonLd, blogPath, parseBlogBody, type BlogLocale, type PublicBlogPost } from "@/lib/blog/blog";
import { HOME_PAGE_PATHS } from "@/lib/homePages";

const COPY = {
  de: { title: "Blog", intro: "Reisetipps und Stadtgeschichten von CITYWALK.", empty: "Noch keine Beiträge.", back: "Alle Beiträge", cta: "CITYWALK entdecken", read: "Lesen", other: "Auch auf" },
  en: { title: "Blog", intro: "Travel tips and city stories from CITYWALK.", empty: "No posts yet.", back: "All posts", cta: "Discover CITYWALK", read: "Read", other: "Also in" },
} as const;
const LANGUAGE_NAME = { de: "Deutsch", en: "English" } as const;

function formatDate(date: Date, locale: BlogLocale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(date);
}

export function BlogIndexPage({ locale, posts }: Readonly<{ locale: BlogLocale; posts: readonly PublicBlogPost[] }>) {
  const copy = COPY[locale];
  return (
    <PublicInfoLayout locale={locale}>
      <h1 className="text-4xl font-bold tracking-[-0.045em] sm:text-5xl">{copy.title}</h1>
      <p className="mt-4 max-w-2xl text-lg">{copy.intro}</p>
      {posts.length === 0 ? <p className="mt-10">{copy.empty}</p> : (
        <ul className="mt-10 space-y-8">
          {posts.map((post) => (
            <li key={post.slug}>
              <article>
                {/* eslint-disable-next-line @next/next/no-img-element -- served by the media route */}
                {post.cover ? <img alt={post.cover.alt} className="mb-3 aspect-[16/9] w-full max-w-2xl rounded-xl object-cover" height={post.cover.height ?? undefined} loading="lazy" src={post.cover.path} width={post.cover.width ?? undefined} /> : null}
                <h2 className="text-2xl font-bold tracking-[-0.03em]">
                  <Link href={blogPath(locale, post.slug)}>{post.title}</Link>
                </h2>
                <p className="mt-1 text-sm"><time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt, locale)}</time></p>
                <p className="mt-2 max-w-2xl">{post.summary}</p>
              </article>
            </li>
          ))}
        </ul>
      )}
    </PublicInfoLayout>
  );
}

export function BlogArticlePage({ post }: Readonly<{ post: PublicBlogPost }>) {
  const copy = COPY[post.locale];
  return (
    <PublicInfoLayout locale={post.locale}>
      <article>
        <p><Link href={blogPath(post.locale)}>{copy.back}</Link></p>
        <h1 className="mt-4 text-4xl font-bold tracking-[-0.045em] sm:text-5xl">{post.title}</h1>
        <p className="mt-3 text-sm"><time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt, post.locale)}</time></p>
        {post.cover ? (
          <figure className="mt-6 max-w-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by the media route */}
            <img alt={post.cover.alt} className="aspect-[16/9] w-full rounded-xl object-cover" height={post.cover.height ?? undefined} src={post.cover.path} width={post.cover.width ?? undefined} />
            {post.cover.credit ? <figcaption className="mt-2 text-xs">{post.cover.credit}</figcaption> : null}
          </figure>
        ) : null}
        <div className="mt-8 max-w-2xl space-y-5 text-lg leading-8">
          {parseBlogBody(post.body).map((block, index) => block.type === "heading"
            ? <h2 key={index} className="pt-4 text-2xl font-bold tracking-[-0.03em]">{block.text}</h2>
            : <p key={index}>{block.text}</p>)}
        </div>
        {post.alternates.length > 0 ? (
          <p className="mt-8 text-sm">
            {copy.other}{" "}
            {post.alternates.map((alternate) => (
              <Link key={alternate.locale} href={blogPath(alternate.locale, alternate.slug)} lang={alternate.locale} hrefLang={alternate.locale}>
                {LANGUAGE_NAME[alternate.locale]}
              </Link>
            ))}
          </p>
        ) : null}
        <p className="mt-10"><Link href={HOME_PAGE_PATHS.traveler[post.locale]}>{copy.cta}</Link></p>
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleJsonLd(post) }} />
    </PublicInfoLayout>
  );
}
