import type { SeasonalWindow } from "../../packages/traveler-core/src/seasonalWindow";
import {
  boolean,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { PlacePracticalInfo, PracticalKind } from "@/lib/content/practicalInfo";
import { PARTNER_TYPES, type PartnerContact, type PartnerPublishedProfile } from "../lib/partners/types";

import type { PlaceFact } from "@/data/places";
import type { PlaceRevisionSnapshot } from "@/lib/admin/content/placeRevision";

function contentTimestamps() {
  return {
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  };
}

function actorColumns() {
  return {
    createdByUserId: text("created_by_user_id"),
    updatedByUserId: text("updated_by_user_id"),
  };
}

export const publicationStatusEnum = pgEnum("publication_status", [
  "draft",
  "in_review",
  "approved",
  "published",
  "archived",
]);

export const placeCategoryEnum = pgEnum("place_category", [
  "see",
  "eat",
  "fun",
]);

export const placeEnvironmentEnum = pgEnum("place_environment", [
  "indoor",
  "outdoor",
  "mixed",
]);

export const placePricingEnum = pgEnum("place_pricing", [
  "free",
  "paid",
  "mixed",
  "unknown",
]);

export const placeStatusEnum = pgEnum("place_status", [
  "open",
  "closed",
  "renovation",
  "seasonal",
  "unknown",
]);

export const cityQualityGateStatusEnum = pgEnum("city_quality_gate_status", [
  "pending",
  "passed",
  "failed",
]);

export const cityPremiumReadinessStatusEnum = pgEnum(
  "city_premium_readiness_status",
  ["not_required", "pending", "ready"],
);

export const mediaKindEnum = pgEnum("media_kind", [
  "image",
  "audio",
  "video",
  "document",
]);

export const mediaLifecycleEnum = pgEnum("media_lifecycle", [
  "uploading",
  "pending_review",
  "approved",
  "rejected",
  "archived",
]);

export const mediaAccessLevelEnum = pgEnum("media_access_level", [
  "public",
  "premium",
]);

export const mediaSourceTypeEnum = pgEnum("media_source_type", [
  "upload",
  "external",
]);

export const mediaRightsBasisEnum = pgEnum("media_rights_basis", [
  "owned",
  "commissioned",
  "licensed",
  "creative_commons",
  "public_domain",
  "partner_supplied",
  "other",
]);

export const externalVideoProviderEnum = pgEnum("external_video_provider", [
  "youtube",
  "vimeo",
]);

export const mediaPurposeEnum = pgEnum("media_purpose", [
  "hero",
  "card",
  "gallery",
  "thumbnail",
  "audio",
  "video",
  "document",
]);

export const citiesTable = pgTable("cities", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  countryCode: text("country_code"),
  timezone: text("timezone"),
  publicationStatus: publicationStatusEnum("publication_status")
    .default("draft")
    .notNull(),
  ...actorColumns(),
  ...contentTimestamps(),
});

export const cityLaunchReadinessTable = pgTable("city_launch_readiness", {
  cityId: integer("city_id")
    .primaryKey()
    .references(() => citiesTable.id, { onDelete: "cascade" }),
  targetPlaceCount: integer("target_place_count").notNull(),
  requiredContentLocales: text("required_content_locales").array().notNull(),
  reviewedContentLocales: text("reviewed_content_locales").array().notNull(),
  requiredAudioLocales: text("required_audio_locales").array().notNull(),
  audioTargetPlaceCount: integer("audio_target_place_count").notNull(),
  minimumVerifiedAiPlaceCount: integer("minimum_verified_ai_place_count").notNull(),
  webQaStatus: cityQualityGateStatusEnum("web_qa_status")
    .default("pending")
    .notNull(),
  nativeQaStatus: cityQualityGateStatusEnum("native_qa_status")
    .default("pending")
    .notNull(),
  travelerQaStatus: cityQualityGateStatusEnum("traveler_qa_status")
    .default("pending")
    .notNull(),
  premiumContentStatus: cityPremiumReadinessStatusEnum(
    "premium_content_status",
  )
    .default("not_required")
    .notNull(),
  notes: text("notes"),
  ...actorColumns(),
  ...contentTimestamps(),
});

export const cityLocalizationsTable = pgTable(
  "city_localizations",
  {
    id: serial("id").primaryKey(),
    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    name: text("name").notNull(),
    shortDescription: text("short_description"),
    description: text("description"),
    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    uniqueIndex("city_localizations_city_locale_unique").on(
      table.cityId,
      table.locale,
    ),
  ],
);

export const partnerTypeEnum = pgEnum("partner_type", PARTNER_TYPES);

/**
 * Museums, hotels and attractions (#487). The columns are the editable draft;
 * `published_profile` is the last version CITYWALK approved and the only one
 * travelers can see. Ending a partnership hides the branding, never content.
 */
export const partnersTable = pgTable(
  "partners",
  {
    id: serial("id").primaryKey(),
    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, { onDelete: "restrict" }),
    slug: text("slug").notNull().unique(),
    type: partnerTypeEnum("type").notNull(),
    name: text("name").notNull(),
    logoMediaAssetId: integer("logo_media_asset_id"),
    contact: jsonb("contact").$type<PartnerContact>(),
    publicationStatus: publicationStatusEnum("publication_status")
      .default("draft")
      .notNull(),
    publishedProfile: jsonb("published_profile").$type<PartnerPublishedProfile>(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    // Target of the same-city foreign keys on places and tours.
    unique("partners_id_city_unique").on(table.id, table.cityId),
    index("partners_city_id_idx").on(table.cityId),
    foreignKey({
      name: "partners_logo_same_city_fk",
      columns: [table.logoMediaAssetId, table.cityId],
      foreignColumns: [mediaAssetsTable.id, mediaAssetsTable.cityId],
    }).onDelete("restrict"),
  ],
);

/**
 * Anonymous totals per partner stop, month, language and event (#493). There is
 * no visitor, device, IP or exact time, so a row can never describe one person.
 */
export const partnerListenCountsTable = pgTable(
  "partner_listen_counts",
  {
    partnerId: integer("partner_id").notNull().references(() => partnersTable.id, { onDelete: "cascade" }),
    placeId: integer("place_id").notNull().references(() => placesTable.id, { onDelete: "cascade" }),
    /** First day of the UTC month. */
    month: date("month").notNull(),
    locale: text("locale").notNull(),
    event: text("event").notNull(),
    count: integer("count").default(1).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.partnerId, table.placeId, table.month, table.locale, table.event] }),
    index("partner_listen_counts_place_id_idx").on(table.placeId),
  ],
);

export const placesTable = pgTable(
  "places",
  {
    id: serial("id").primaryKey(),

    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, {
        onDelete: "cascade",
      }),

    slug: text("slug").notNull(),

    category: placeCategoryEnum("category").notNull(),

    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),

    durationMinutes: integer("duration_minutes").notNull(),

    environment: placeEnvironmentEnum("environment").notNull(),

    pricing: placePricingEnum("pricing").notNull(),

    status: placeStatusEnum("status"),

    statusVerifiedAt: date("status_verified_at"),

    visitNoteVerifiedAt: date("visit_note_verified_at"),

    visitNoteValidUntil: date("visit_note_valid_until"),
    season: jsonb("season").$type<SeasonalWindow>(),

    image: text("image"),

    // #514 practical facts; verified date follows the visit-info freshness rules.
    practicalInfo: jsonb("practical_info").$type<PlacePracticalInfo>(),
    practicalInfoVerifiedAt: date("practical_info_verified_at"),
    mustSee: boolean("must_see").default(false).notNull(),
    practicalKind: text("practical_kind").$type<PracticalKind>(),

    // #487: set only through the partner pages, never by the place form.
    partnerId: integer("partner_id"),

    tags: text("tags").array().notNull(),

    publicationStatus: publicationStatusEnum("publication_status")
      .default("draft")
      .notNull(),

    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    uniqueIndex("places_city_slug_unique").on(
      table.cityId,
      table.slug,
    ),
    index("places_partner_id_idx").on(table.partnerId),
    foreignKey({
      name: "places_partner_same_city_fk",
      columns: [table.partnerId, table.cityId],
      foreignColumns: [partnersTable.id, partnersTable.cityId],
    }).onDelete("restrict"),
  ],
);

export const placeLocalizationsTable = pgTable(
  "place_localizations",
  {
    id: serial("id").primaryKey(),
    placeId: integer("place_id")
      .notNull()
      .references(() => placesTable.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    name: text("name").notNull(),
    shortDescription: text("short_description").notNull(),
    description: text("description"),
    story: text("story"),
    narrationScript: text("narration_script"),
    visitNotes: text("visit_notes"),
    facts: jsonb("facts").$type<PlaceFact[]>().default([]).notNull(),
    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    uniqueIndex("place_localizations_place_locale_unique").on(
      table.placeId,
      table.locale,
    ),
  ],
);

export const contentTagsTable = pgTable("content_tags", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  label: text("label").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const placeContentTagsTable = pgTable(
  "place_content_tags",
  {
    placeId: integer("place_id")
      .notNull()
      .references(() => placesTable.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => contentTagsTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.placeId, table.tagId] }),
    index("place_content_tags_tag_id_idx").on(table.tagId),
  ],
);

export const toursTable = pgTable(
  "tours",
  {
    id: serial("id").primaryKey(),
    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    publicationStatus: publicationStatusEnum("publication_status")
      .default("draft")
      .notNull(),
    estimatedDurationMinutes: integer("estimated_duration_minutes"),
    requiresCityPass: boolean("requires_city_pass").default(false).notNull(),
    partnerId: integer("partner_id"),
    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    uniqueIndex("tours_city_slug_unique").on(table.cityId, table.slug),
    index("tours_partner_id_idx").on(table.partnerId),
    foreignKey({
      name: "tours_partner_same_city_fk",
      columns: [table.partnerId, table.cityId],
      foreignColumns: [partnersTable.id, partnersTable.cityId],
    }).onDelete("restrict"),
  ],
);

export const tourLocalizationsTable = pgTable(
  "tour_localizations",
  {
    id: serial("id").primaryKey(),
    tourId: integer("tour_id")
      .notNull()
      .references(() => toursTable.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    title: text("title").notNull(),
    shortDescription: text("short_description"),
    description: text("description"),
    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    uniqueIndex("tour_localizations_tour_locale_unique").on(
      table.tourId,
      table.locale,
    ),
  ],
);

export const tourStopsTable = pgTable(
  "tour_stops",
  {
    tourId: integer("tour_id")
      .notNull()
      .references(() => toursTable.id, { onDelete: "cascade" }),
    placeId: integer("place_id")
      .notNull()
      .references(() => placesTable.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    visitDurationMinutes: integer("visit_duration_minutes"),
  },
  (table) => [
    primaryKey({ columns: [table.tourId, table.position] }),
    uniqueIndex("tour_stops_tour_place_unique").on(
      table.tourId,
      table.placeId,
    ),
    index("tour_stops_place_id_idx").on(table.placeId),
  ],
);

export const placeRevisionsTable = pgTable(
  "place_revisions",
  {
    id: serial("id").primaryKey(),
    placeId: integer("place_id")
      .notNull()
      .references(() => placesTable.id, { onDelete: "cascade" }),
    revisionNumber: integer("revision_number").notNull(),
    snapshot: jsonb("snapshot").$type<PlaceRevisionSnapshot>().notNull(),
    isCurrent: boolean("is_current").default(false).notNull(),
    publishedByUserId: text("published_by_user_id"),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("place_revisions_place_number_unique").on(
      table.placeId,
      table.revisionNumber,
    ),
    index("place_revisions_place_current_idx").on(table.placeId, table.isCurrent),
  ],
);

export const contentSourcesTable = pgTable(
  "content_sources",
  {
    id: serial("id").primaryKey(),
    publisher: text("publisher").notNull(),
    title: text("title").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    verifiedAt: date("verified_at").notNull(),
    validUntil: date("valid_until"),
    notes: text("notes"),
    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    uniqueIndex("content_sources_canonical_url_unique").on(table.canonicalUrl),
  ],
);

export const placeSourcesTable = pgTable(
  "place_sources",
  {
    placeId: integer("place_id")
      .notNull()
      .references(() => placesTable.id, { onDelete: "cascade" }),
    sourceId: integer("source_id")
      .notNull()
      .references(() => contentSourcesTable.id, { onDelete: "restrict" }),
    required: boolean("required").default(true).notNull(),
    createdByUserId: text("created_by_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.placeId, table.sourceId] }),
    index("place_sources_source_id_idx").on(table.sourceId),
  ],
);

export const citySourcesTable = pgTable(
  "city_sources",
  {
    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, { onDelete: "cascade" }),
    sourceId: integer("source_id")
      .notNull()
      .references(() => contentSourcesTable.id, { onDelete: "restrict" }),
    required: boolean("required").default(true).notNull(),
    createdByUserId: text("created_by_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.cityId, table.sourceId] }),
    index("city_sources_source_id_idx").on(table.sourceId),
  ],
);

export const verifiedKnowledgeChunksTable = pgTable(
  "verified_knowledge_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    placeId: integer("place_id")
      .notNull()
      .references(() => placesTable.id, { onDelete: "cascade" }),
    sourceId: integer("source_id")
      .notNull()
      .references(() => contentSourcesTable.id, { onDelete: "restrict" }),
    locale: text("locale").notNull(),
    text: text("text").notNull(),
    topics: text("topics").array().default([]).notNull(),
    priority: integer("priority").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    index("verified_knowledge_chunks_place_locale_active_idx").on(
      table.placeId,
      table.locale,
      table.isActive,
    ),
    index("verified_knowledge_chunks_source_id_idx").on(table.sourceId),
  ],
);

export const contentWorkflowEventsTable = pgTable(
  "content_workflow_events",
  {
    id: serial("id").primaryKey(),
    entityType: text("entity_type").notNull(),
    entityId: integer("entity_id").notNull(),
    action: text("action").notNull(),
    fromStatus: publicationStatusEnum("from_status").notNull(),
    toStatus: publicationStatusEnum("to_status").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("content_workflow_events_entity_idx").on(
      table.entityType,
      table.entityId,
      table.createdAt,
    ),
  ],
);

export const mediaAssetsTable = pgTable(
  "media_assets",
  {
    id: serial("id").primaryKey(),
    assetKey: uuid("asset_key").notNull().unique(),
    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, { onDelete: "restrict" }),
    kind: mediaKindEnum("kind").notNull(),
    sourceType: mediaSourceTypeEnum("source_type").notNull(),
    storageProvider: text("storage_provider"),
    objectKey: text("object_key").unique(),
    originalFilename: text("original_filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes"),
    expectedSizeBytes: integer("expected_size_bytes"),
    checksumSha256: text("checksum_sha256"),
    width: integer("width"),
    height: integer("height"),
    durationSeconds: doublePrecision("duration_seconds"),
    locale: text("locale"),
    approvalStatus: mediaLifecycleEnum("approval_status")
      .default("uploading")
      .notNull(),
    accessLevel: mediaAccessLevelEnum("access_level")
      .default("public")
      .notNull(),
    externalVideoProvider: externalVideoProviderEnum("external_video_provider"),
    externalVideoId: text("external_video_id"),
    canonicalUrl: text("canonical_url"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    uploadExpiresAt: timestamp("upload_expires_at", { withTimezone: true }),
    ...actorColumns(),
    ...contentTimestamps(),
  },
  (table) => [
    uniqueIndex("media_assets_id_city_unique").on(table.id, table.cityId),
    index("media_assets_city_id_idx").on(table.cityId),
    index("media_assets_kind_status_idx").on(
      table.kind,
      table.approvalStatus,
    ),
    index("media_assets_created_at_idx").on(table.createdAt),
  ],
);

/** Files a partner uploaded in the partner portal (#488), always of its own city. */
export const partnerMediaTable = pgTable(
  "partner_media",
  {
    mediaAssetId: integer("media_asset_id").primaryKey(),
    partnerId: integer("partner_id").notNull(),
    cityId: integer("city_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("partner_media_partner_id_idx").on(table.partnerId),
    foreignKey({
      name: "partner_media_asset_same_city_fk",
      columns: [table.mediaAssetId, table.cityId],
      foreignColumns: [mediaAssetsTable.id, mediaAssetsTable.cityId],
    }).onDelete("cascade"),
    foreignKey({
      name: "partner_media_partner_same_city_fk",
      columns: [table.partnerId, table.cityId],
      foreignColumns: [partnersTable.id, partnersTable.cityId],
    }).onDelete("restrict"),
  ],
);

export const mediaAssetRightsTable = pgTable(
  "media_asset_rights",
  {
    mediaAssetId: integer("media_asset_id")
      .primaryKey()
      .references(() => mediaAssetsTable.id, { onDelete: "cascade" }),
    rightsBasis: mediaRightsBasisEnum("rights_basis").notNull(),
    creator: text("creator"),
    rightsHolder: text("rights_holder"),
    attributionRequired: boolean("attribution_required")
      .default(false)
      .notNull(),
    attributionText: text("attribution_text"),
    evidenceReference: text("evidence_reference"),
    rightsNotes: text("rights_notes"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedByUserId: text("verified_by_user_id"),
    ...actorColumns(),
    ...contentTimestamps(),
  },
);

export const audioGenerationMetadataTable = pgTable(
  "audio_generation_metadata",
  {
    mediaAssetId: integer("media_asset_id")
      .primaryKey()
      .references(() => mediaAssetsTable.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    voiceId: text("voice_id"),
    sourceLocale: text("source_locale").notNull(),
    sourceField: text("source_field").notNull(),
    sourceTextHash: text("source_text_hash").notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audio_generation_metadata_source_idx").on(
      table.sourceLocale,
      table.sourceTextHash,
    ),
  ],
);

function mediaAttachmentColumns() {
  return {
    id: serial("id").primaryKey(),
    mediaAssetId: integer("media_asset_id")
      .notNull()
      .references(() => mediaAssetsTable.id, { onDelete: "restrict" }),
    purpose: mediaPurposeEnum("purpose").notNull(),
    position: integer("position").default(0).notNull(),
    locale: text("locale").default("").notNull(),
    createdByUserId: text("created_by_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  };
}

export const cityMediaTable = pgTable(
  "city_media",
  {
    ...mediaAttachmentColumns(),
    cityId: integer("city_id")
      .notNull()
      .references(() => citiesTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("city_media_slot_unique").on(
      table.cityId,
      table.purpose,
      table.locale,
      table.position,
    ),
    index("city_media_asset_id_idx").on(table.mediaAssetId),
  ],
);

export const placeMediaTable = pgTable(
  "place_media",
  {
    ...mediaAttachmentColumns(),
    placeId: integer("place_id")
      .notNull()
      .references(() => placesTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("place_media_slot_unique").on(
      table.placeId,
      table.purpose,
      table.locale,
      table.position,
    ),
    index("place_media_asset_id_idx").on(table.mediaAssetId),
  ],
);

export const tourMediaTable = pgTable(
  "tour_media",
  {
    ...mediaAttachmentColumns(),
    tourId: integer("tour_id")
      .notNull()
      .references(() => toursTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("tour_media_slot_unique").on(
      table.tourId,
      table.purpose,
      table.locale,
      table.position,
    ),
    index("tour_media_asset_id_idx").on(table.mediaAssetId),
  ],
);

export type CityRow = typeof citiesTable.$inferSelect;
export type NewCityRow = typeof citiesTable.$inferInsert;
export type CityLaunchReadinessRow =
  typeof cityLaunchReadinessTable.$inferSelect;

export type PartnerRow = typeof partnersTable.$inferSelect;
export type PlaceRow = typeof placesTable.$inferSelect;
export type NewPlaceRow = typeof placesTable.$inferInsert;
export type CityLocalizationRow = typeof cityLocalizationsTable.$inferSelect;
export type CitySourceRow = typeof citySourcesTable.$inferSelect;
export type PlaceLocalizationRow = typeof placeLocalizationsTable.$inferSelect;
export type PlaceRevisionRow = typeof placeRevisionsTable.$inferSelect;
export type ContentTagRow = typeof contentTagsTable.$inferSelect;
export type TourRow = typeof toursTable.$inferSelect;
export type TourLocalizationRow = typeof tourLocalizationsTable.$inferSelect;
export type TourStopRow = typeof tourStopsTable.$inferSelect;
export type ContentSourceRow = typeof contentSourcesTable.$inferSelect;
export type PlaceSourceRow = typeof placeSourcesTable.$inferSelect;
export type VerifiedKnowledgeChunkRow =
  typeof verifiedKnowledgeChunksTable.$inferSelect;
export type ContentWorkflowEventRow = typeof contentWorkflowEventsTable.$inferSelect;
export type MediaAssetRow = typeof mediaAssetsTable.$inferSelect;
export type NewMediaAssetRow = typeof mediaAssetsTable.$inferInsert;
export type MediaAssetRightsRow = typeof mediaAssetRightsTable.$inferSelect;
export type NewMediaAssetRightsRow = typeof mediaAssetRightsTable.$inferInsert;
export type AudioGenerationMetadataRow =
  typeof audioGenerationMetadataTable.$inferSelect;
export type CityMediaRow = typeof cityMediaTable.$inferSelect;
export type PlaceMediaRow = typeof placeMediaTable.$inferSelect;
export type TourMediaRow = typeof tourMediaTable.$inferSelect;
