ALTER TABLE "places" ADD COLUMN "practical_info" jsonb;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "practical_info_verified_at" date;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "must_see" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "practical_kind" text;