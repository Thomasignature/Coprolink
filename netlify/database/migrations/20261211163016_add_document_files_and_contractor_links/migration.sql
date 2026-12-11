CREATE TABLE "contractor_links" (
	"id" serial PRIMARY KEY,
	"building_id" integer NOT NULL,
	"ticket_id" integer NOT NULL,
	"contractor_name" text NOT NULL,
	"token_hash" text NOT NULL UNIQUE,
	"token_hint" text DEFAULT '' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"revoked_at" timestamp,
	"last_used_at" timestamp,
	"created_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "content_type" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "size_bytes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "uploaded_by_user_id" text;--> statement-breakpoint
CREATE INDEX "contractor_links_ticket_idx" ON "contractor_links" ("ticket_id");--> statement-breakpoint
ALTER TABLE "contractor_links" ADD CONSTRAINT "contractor_links_building_id_buildings_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "contractor_links" ADD CONSTRAINT "contractor_links_ticket_id_tickets_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "contractor_links" ADD CONSTRAINT "contractor_links_created_by_user_id_users_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_user_id_users_id_fkey" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;