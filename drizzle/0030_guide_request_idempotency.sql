ALTER TABLE "rate_limit_events" ADD COLUMN "request_key" text;--> statement-breakpoint
ALTER TABLE "rate_limit_events" ADD COLUMN "request_digest" text;--> statement-breakpoint
ALTER TABLE "rate_limit_events" ADD COLUMN "lease_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rate_limit_events" ADD COLUMN "response" jsonb;--> statement-breakpoint
CREATE UNIQUE INDEX "rate_limit_events_request_idx" ON "rate_limit_events" USING btree ("scope","identifier_hash","request_key");