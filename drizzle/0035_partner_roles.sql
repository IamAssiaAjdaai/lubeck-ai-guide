ALTER TYPE "public"."staff_role" ADD VALUE 'partner_editor';--> statement-breakpoint
ALTER TYPE "public"."staff_role" ADD VALUE 'partner_viewer';--> statement-breakpoint
CREATE TABLE "partner_media" (
	"media_asset_id" integer PRIMARY KEY NOT NULL,
	"partner_id" integer NOT NULL,
	"city_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "staff_invitations" DROP CONSTRAINT "staff_invitations_invitable_role";--> statement-breakpoint
ALTER TABLE "staff_invitations" ADD COLUMN "partner_id" integer;--> statement-breakpoint
ALTER TABLE "staff_memberships" ADD COLUMN "partner_id" integer;--> statement-breakpoint
ALTER TABLE "partner_media" ADD CONSTRAINT "partner_media_asset_same_city_fk" FOREIGN KEY ("media_asset_id","city_id") REFERENCES "public"."media_assets"("id","city_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_media" ADD CONSTRAINT "partner_media_partner_same_city_fk" FOREIGN KEY ("partner_id","city_id") REFERENCES "public"."partners"("id","city_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "partner_media_partner_id_idx" ON "partner_media" USING btree ("partner_id");--> statement-breakpoint
ALTER TABLE "staff_invitations" ADD CONSTRAINT "staff_invitations_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_memberships" ADD CONSTRAINT "staff_memberships_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "staff_memberships_partner_id_idx" ON "staff_memberships" USING btree ("partner_id");--> statement-breakpoint
ALTER TABLE "staff_invitations" ADD CONSTRAINT "staff_invitations_partner_scope" CHECK (("staff_invitations"."role"::text IN ('partner_editor', 'partner_viewer')) = ("staff_invitations"."partner_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "staff_invitations" ADD CONSTRAINT "staff_invitations_invitable_role" CHECK ("staff_invitations"."role"::text IN ('content_editor', 'reviewer_publisher', 'partner_editor', 'partner_viewer'));--> statement-breakpoint
ALTER TABLE "staff_memberships" ADD CONSTRAINT "staff_memberships_partner_scope" CHECK (("staff_memberships"."role"::text IN ('partner_editor', 'partner_viewer')) = ("staff_memberships"."partner_id" IS NOT NULL) AND NOT ("staff_memberships"."partner_id" IS NOT NULL AND "staff_memberships"."global_access"));