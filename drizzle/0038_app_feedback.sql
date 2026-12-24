CREATE TABLE "app_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area" text NOT NULL,
	"rating" smallint,
	"message" text NOT NULL,
	"locale" text,
	"screen" text,
	"app_version" text,
	"platform" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "app_feedback_created_at_idx" ON "app_feedback" USING btree ("created_at");