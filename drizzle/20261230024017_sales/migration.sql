CREATE TABLE "sale_lines" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sale_lines_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"sale_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"unit" varchar(50) NOT NULL,
	"price" numeric(12,2) NOT NULL,
	"quantity" numeric(14,3) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sale_lines_sale_id_item_id_unique" UNIQUE("sale_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "sales" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sales_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"checkout_key" uuid NOT NULL UNIQUE,
	"date" date NOT NULL,
	"total" numeric(30,2) NOT NULL,
	"tax_mode" varchar(50) NOT NULL,
	"tax_name" varchar(255) DEFAULT '' NOT NULL,
	"tax_rate" numeric(5,2) DEFAULT '0' NOT NULL,
	"tax_amount" numeric(30,2) DEFAULT '0' NOT NULL,
	"payment_method" varchar(50) NOT NULL,
	"received" numeric(30,2) NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fields" ADD COLUMN "key" varchar(50);--> statement-breakpoint
ALTER TABLE "stock_entries" ADD COLUMN "sale_id" integer;--> statement-breakpoint
ALTER TABLE "fields" ADD CONSTRAINT "fields_page_id_key_unique" UNIQUE("page_id","key");--> statement-breakpoint
CREATE INDEX "sale_lines_item_id_index" ON "sale_lines" ("item_id");--> statement-breakpoint
CREATE INDEX "sales_created_by_id_index" ON "sales" ("created_by_id");--> statement-breakpoint
CREATE INDEX "stock_entries_sale_id_index" ON "stock_entries" ("sale_id");--> statement-breakpoint
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_sale_id_sales_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_item_id_items_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id");--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_sale_id_sales_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id");