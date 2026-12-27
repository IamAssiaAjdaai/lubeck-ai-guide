import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { mediaAssetsTable } from "@/db/schema";

/**
 * Editorial blog posts for the public website (#645). One row is one post in
 * one language; `groupId` ties the language versions of the same article
 * together so hreflang only links versions that really exist. Only rows with
 * status "published" are public. The body is plain text (blank line = new
 * paragraph, "## " = heading), never HTML.
 */
export const blogPostsTable = pgTable(
  "blog_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id").defaultRandom().notNull(),
    slug: text("slug").notNull(),
    /** de | en */
    locale: text("locale").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    body: text("body").notNull(),
    /** draft | in_review | published | archived */
    status: text("status").notNull().default("draft"),
    /**
     * Optional cover image from the media library (#645). It is shown publicly only
     * while the asset is an approved, public, rights-verified image.
     */
    coverMediaAssetId: integer("cover_media_asset_id").references(() => mediaAssetsTable.id, { onDelete: "restrict" }),
    coverAlt: text("cover_alt"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("blog_posts_slug_locale_idx").on(table.slug, table.locale),
    index("blog_posts_status_published_idx").on(table.status, table.publishedAt),
    index("blog_posts_group_idx").on(table.groupId),
  ],
);
