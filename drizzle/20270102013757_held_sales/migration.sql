CREATE TABLE "held_sale_lines" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "held_sale_lines_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"held_sale_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"unit" varchar(50) NOT NULL,
	"quantity" numeric(14,3) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "held_sale_lines_held_sale_id_item_id_unique" UNIQUE("held_sale_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "held_sales" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "held_sales_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"hold_key" uuid NOT NULL UNIQUE,
	"location_id" integer,
	"customer_id" integer,
	"note" varchar(100) DEFAULT '' NOT NULL,
	"closed_at" timestamp with time zone,
	"close_key" uuid,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "held_sales_open_location" CHECK ("closed_at" is not null or "location_id" is not null)
);
--> statement-breakpoint
CREATE INDEX "held_sale_lines_item_id_index" ON "held_sale_lines" ("item_id");--> statement-breakpoint
CREATE INDEX "held_sales_location_id_index" ON "held_sales" ("location_id");--> statement-breakpoint
CREATE INDEX "held_sales_customer_id_index" ON "held_sales" ("customer_id");--> statement-breakpoint
CREATE INDEX "held_sales_created_by_id_index" ON "held_sales" ("created_by_id");--> statement-breakpoint
ALTER TABLE "held_sale_lines" ADD CONSTRAINT "held_sale_lines_held_sale_id_held_sales_id_fkey" FOREIGN KEY ("held_sale_id") REFERENCES "held_sales"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "held_sale_lines" ADD CONSTRAINT "held_sale_lines_item_id_items_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id");--> statement-breakpoint
ALTER TABLE "held_sales" ADD CONSTRAINT "held_sales_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id");--> statement-breakpoint
ALTER TABLE "held_sales" ADD CONSTRAINT "held_sales_customer_id_customers_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id");--> statement-breakpoint
ALTER TABLE "held_sales" ADD CONSTRAINT "held_sales_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;