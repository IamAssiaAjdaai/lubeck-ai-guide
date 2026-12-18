CREATE TYPE "public"."partner_type" AS ENUM('museum', 'hotel', 'attraction');--> statement-breakpoint
CREATE TABLE "partners" (
	"id" serial PRIMARY KEY NOT NULL,
	"city_id" integer NOT NULL,
	"slug" text NOT NULL,
	"type" "partner_type" NOT NULL,
	"name" text NOT NULL,
	"logo_media_asset_id" integer,
	"contact" jsonb,
	"publication_status" "publication_status" DEFAULT 'draft' NOT NULL,
	"published_profile" jsonb,
	"published_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"created_by_user_id" text,
	"updated_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partners_slug_unique" UNIQUE("slug"),
	CONSTRAINT "partners_id_city_unique" UNIQUE("id","city_id")
);
--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "partner_id" integer;--> statement-breakpoint
ALTER TABLE "tours" ADD COLUMN "partner_id" integer;--> statement-breakpoint
ALTER TABLE "partners" ADD CONSTRAINT "partners_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partners" ADD CONSTRAINT "partners_logo_same_city_fk" FOREIGN KEY ("logo_media_asset_id","city_id") REFERENCES "public"."media_assets"("id","city_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "partners_city_id_idx" ON "partners" USING btree ("city_id");--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_partner_same_city_fk" FOREIGN KEY ("partner_id","city_id") REFERENCES "public"."partners"("id","city_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tours" ADD CONSTRAINT "tours_partner_same_city_fk" FOREIGN KEY ("partner_id","city_id") REFERENCES "public"."partners"("id","city_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "places_partner_id_idx" ON "places" USING btree ("partner_id");--> statement-breakpoint
CREATE INDEX "tours_partner_id_idx" ON "tours" USING btree ("partner_id");