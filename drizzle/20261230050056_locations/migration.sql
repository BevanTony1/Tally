CREATE TABLE "locations" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "locations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(255) NOT NULL UNIQUE,
	"address" text DEFAULT '' NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transfer_lines" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "transfer_lines_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"transfer_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"quantity" numeric(14,3) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transfer_lines_transfer_id_item_id_unique" UNIQUE("transfer_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "transfers" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "transfers_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"from_id" integer NOT NULL,
	"to_id" integer NOT NULL,
	"date" date NOT NULL,
	"note" varchar(255) DEFAULT '' NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- There is always at least one location. Everything from before there were locations is there.
INSERT INTO "locations" ("name") VALUES ('Main location');--> statement-breakpoint
ALTER TABLE "receipts" ADD COLUMN "location_id" integer;--> statement-breakpoint
UPDATE "receipts" SET "location_id" = (SELECT "id" FROM "locations" WHERE "name" = 'Main location');--> statement-breakpoint
ALTER TABLE "receipts" ALTER COLUMN "location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "location_id" integer;--> statement-breakpoint
UPDATE "sales" SET "location_id" = (SELECT "id" FROM "locations" WHERE "name" = 'Main location');--> statement-breakpoint
ALTER TABLE "sales" ALTER COLUMN "location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "stock_entries" ADD COLUMN "location_id" integer;--> statement-breakpoint
UPDATE "stock_entries" SET "location_id" = (SELECT "id" FROM "locations" WHERE "name" = 'Main location');--> statement-breakpoint
ALTER TABLE "stock_entries" ALTER COLUMN "location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "stock_entries" ADD COLUMN "transfer_id" integer;--> statement-breakpoint
CREATE INDEX "locations_created_by_id_index" ON "locations" ("created_by_id");--> statement-breakpoint
CREATE INDEX "receipts_location_id_index" ON "receipts" ("location_id");--> statement-breakpoint
CREATE INDEX "sales_location_id_index" ON "sales" ("location_id");--> statement-breakpoint
CREATE INDEX "stock_entries_location_id_index" ON "stock_entries" ("location_id");--> statement-breakpoint
CREATE INDEX "stock_entries_transfer_id_index" ON "stock_entries" ("transfer_id");--> statement-breakpoint
CREATE INDEX "transfer_lines_item_id_index" ON "transfer_lines" ("item_id");--> statement-breakpoint
CREATE INDEX "transfers_from_id_index" ON "transfers" ("from_id");--> statement-breakpoint
CREATE INDEX "transfers_to_id_index" ON "transfers" ("to_id");--> statement-breakpoint
CREATE INDEX "transfers_created_by_id_index" ON "transfers" ("created_by_id");--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id");--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id");--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id");--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_transfer_id_transfers_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "transfers"("id");--> statement-breakpoint
ALTER TABLE "transfer_lines" ADD CONSTRAINT "transfer_lines_transfer_id_transfers_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "transfers"("id");--> statement-breakpoint
ALTER TABLE "transfer_lines" ADD CONSTRAINT "transfer_lines_item_id_items_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id");--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_from_id_locations_id_fkey" FOREIGN KEY ("from_id") REFERENCES "locations"("id");--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_to_id_locations_id_fkey" FOREIGN KEY ("to_id") REFERENCES "locations"("id");--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;