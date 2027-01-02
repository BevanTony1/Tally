ALTER TABLE "purchase_orders" ADD COLUMN "submitted_by_id" integer;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD COLUMN "submitted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD COLUMN "approved_by_id" integer;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD COLUMN "rejection_reason" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "role_pages" ADD COLUMN "can_approve" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "purchase_orders_submitted_by_id_index" ON "purchase_orders" ("submitted_by_id");--> statement-breakpoint
CREATE INDEX "purchase_orders_approved_by_id_index" ON "purchase_orders" ("approved_by_id");--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_submitted_by_id_users_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_approved_by_id_users_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL;