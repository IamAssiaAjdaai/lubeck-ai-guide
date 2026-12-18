CREATE TABLE "partner_listen_counts" (
	"partner_id" integer NOT NULL,
	"place_id" integer NOT NULL,
	"month" date NOT NULL,
	"locale" text NOT NULL,
	"event" text NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "partner_listen_counts_partner_id_place_id_month_locale_event_pk" PRIMARY KEY("partner_id","place_id","month","locale","event")
);
--> statement-breakpoint
ALTER TABLE "partner_listen_counts" ADD CONSTRAINT "partner_listen_counts_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_listen_counts" ADD CONSTRAINT "partner_listen_counts_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "partner_listen_counts_place_id_idx" ON "partner_listen_counts" USING btree ("place_id");