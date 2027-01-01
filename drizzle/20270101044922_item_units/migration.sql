CREATE TABLE "item_units" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "item_units_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"item_id" integer NOT NULL,
	"unit" varchar(50) NOT NULL,
	"size" numeric(14,3) NOT NULL,
	"price" numeric(12,2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "item_units_item_id_unit_unique" UNIQUE("item_id","unit"),
	CONSTRAINT "item_units_size_check" CHECK ("size" > 0)
);
--> statement-breakpoint
ALTER TABLE "purchase_order_lines" ADD COLUMN "unit" varchar(50);--> statement-breakpoint
ALTER TABLE "purchase_order_lines" ADD COLUMN "unit_size" numeric(14,3) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "sale_lines" ADD COLUMN "unit_size" numeric(14,3) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "stock_batches" ALTER COLUMN "cost" SET DATA TYPE numeric(20,6) USING "cost"::numeric(20,6);--> statement-breakpoint
ALTER TABLE "item_units" ADD CONSTRAINT "item_units_item_id_items_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE;