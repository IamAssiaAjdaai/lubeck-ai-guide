CREATE TABLE "staff_problem_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_user_id" text,
	"page_path" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by_user_id" text,
	CONSTRAINT "staff_problem_reports_page_path_shape" CHECK ("staff_problem_reports"."page_path" ~ '^/admin(/|$)' AND char_length("staff_problem_reports"."page_path") <= 500),
	CONSTRAINT "staff_problem_reports_message_length" CHECK (char_length("staff_problem_reports"."message") BETWEEN 1 AND 2000)
);
--> statement-breakpoint
ALTER TABLE "staff_problem_reports" ADD CONSTRAINT "staff_problem_reports_reporter_user_id_user_id_fk" FOREIGN KEY ("reporter_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_problem_reports" ADD CONSTRAINT "staff_problem_reports_resolved_by_user_id_user_id_fk" FOREIGN KEY ("resolved_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "staff_problem_reports_open_idx" ON "staff_problem_reports" USING btree ("created_at") WHERE "staff_problem_reports"."resolved_at" IS NULL;