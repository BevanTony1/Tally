CREATE TABLE "stock_batch_lines" (
	"entry_id" integer,
	"batch_id" integer,
	"quantity" numeric(14,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_batch_lines_pkey" PRIMARY KEY("entry_id","batch_id")
);
--> statement-breakpoint
CREATE TABLE "stock_batches" (
	"entry_id" integer PRIMARY KEY,
	"item_id" integer NOT NULL,
	"cost" numeric(12,2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "cost" numeric(12,2);--> statement-breakpoint
ALTER TABLE "sale_lines" ADD COLUMN "cost" numeric(12,2);--> statement-breakpoint
CREATE INDEX "stock_batch_lines_batch_id_index" ON "stock_batch_lines" ("batch_id");--> statement-breakpoint
CREATE INDEX "stock_batches_item_id_index" ON "stock_batches" ("item_id");--> statement-breakpoint
ALTER TABLE "stock_batch_lines" ADD CONSTRAINT "stock_batch_lines_entry_id_stock_entries_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "stock_entries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stock_batch_lines" ADD CONSTRAINT "stock_batch_lines_batch_id_stock_batches_entry_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "stock_batches"("entry_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stock_batches" ADD CONSTRAINT "stock_batches_entry_id_stock_entries_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "stock_entries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stock_batches" ADD CONSTRAINT "stock_batches_item_id_items_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id");