CREATE TYPE "public"."staff_audit_event" AS ENUM('invitation_created', 'invitation_revoked', 'invitation_accepted', 'role_changed', 'scope_changed', 'access_revoked');--> statement-breakpoint
CREATE TABLE "staff_audit_events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "staff_audit_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"event" "staff_audit_event" NOT NULL,
	"actor_user_id" text,
	"target_user_id" text,
	"invitation_id" uuid,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_audit_events_details_object" CHECK (jsonb_typeof("staff_audit_events"."details") = 'object')
);
--> statement-breakpoint
CREATE TABLE "staff_invitation_city_access" (
	"invitation_id" uuid NOT NULL,
	"city_id" integer NOT NULL,
	CONSTRAINT "staff_invitation_city_access_invitation_id_city_id_pk" PRIMARY KEY("invitation_id","city_id")
);
--> statement-breakpoint
CREATE TABLE "staff_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"role" "staff_role" NOT NULL,
	"token_hash" text NOT NULL,
	"invited_by_user_id" text,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"accepted_user_id" text,
	"revoked_at" timestamp with time zone,
	"revoked_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_invitations_invitable_role" CHECK ("staff_invitations"."role" IN ('content_editor', 'reviewer_publisher')),
	CONSTRAINT "staff_invitations_email_normalized" CHECK ("staff_invitations"."email" = lower(btrim("staff_invitations"."email"))),
	CONSTRAINT "staff_invitations_token_hash_shape" CHECK ("staff_invitations"."token_hash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "staff_invitations_single_outcome" CHECK (NOT ("staff_invitations"."accepted_at" IS NOT NULL AND "staff_invitations"."revoked_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "staff_memberships" ADD COLUMN "last_sign_in_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "staff_audit_events" ADD CONSTRAINT "staff_audit_events_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_audit_events" ADD CONSTRAINT "staff_audit_events_target_user_id_user_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_audit_events" ADD CONSTRAINT "staff_audit_events_invitation_id_staff_invitations_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."staff_invitations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_invitation_city_access" ADD CONSTRAINT "staff_invitation_city_access_invitation_id_staff_invitations_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."staff_invitations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_invitation_city_access" ADD CONSTRAINT "staff_invitation_city_access_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_invitations" ADD CONSTRAINT "staff_invitations_invited_by_user_id_user_id_fk" FOREIGN KEY ("invited_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_invitations" ADD CONSTRAINT "staff_invitations_accepted_user_id_user_id_fk" FOREIGN KEY ("accepted_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_invitations" ADD CONSTRAINT "staff_invitations_revoked_by_user_id_user_id_fk" FOREIGN KEY ("revoked_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "staff_audit_events_occurred_at_idx" ON "staff_audit_events" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "staff_audit_events_target_user_idx" ON "staff_audit_events" USING btree ("target_user_id");--> statement-breakpoint
CREATE INDEX "staff_invitation_city_access_city_id_idx" ON "staff_invitation_city_access" USING btree ("city_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_invitations_token_hash_unique" ON "staff_invitations" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_invitations_pending_email_unique" ON "staff_invitations" USING btree ("email") WHERE "staff_invitations"."accepted_at" IS NULL AND "staff_invitations"."revoked_at" IS NULL;--> statement-breakpoint
CREATE INDEX "staff_invitations_created_at_idx" ON "staff_invitations" USING btree ("created_at");