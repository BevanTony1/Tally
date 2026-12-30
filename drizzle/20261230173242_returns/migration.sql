CREATE TABLE "return_lines" (
	"return_id" integer,
	"sale_line_id" integer,
	"quantity" numeric(14,3) NOT NULL,
	"amount" numeric(30,2) NOT NULL,
	"is_restocked" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "return_lines_pkey" PRIMARY KEY("return_id","sale_line_id")
);
--> statement-breakpoint
CREATE TABLE "returns" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "returns_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"return_key" uuid NOT NULL UNIQUE,
	"sale_id" integer NOT NULL,
	"location_id" integer NOT NULL,
	"date" date NOT NULL,
	"refund_method" varchar(50) NOT NULL,
	"total" numeric(30,2) NOT NULL,
	"tax_amount" numeric(30,2) DEFAULT '0' NOT NULL,
	"note" varchar(255) DEFAULT '' NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stock_entries" ADD COLUMN "return_id" integer;--> statement-breakpoint
CREATE INDEX "return_lines_sale_line_id_index" ON "return_lines" ("sale_line_id");--> statement-breakpoint
CREATE INDEX "returns_sale_id_index" ON "returns" ("sale_id");--> statement-breakpoint
CREATE INDEX "returns_location_id_index" ON "returns" ("location_id");--> statement-breakpoint
CREATE INDEX "returns_created_by_id_index" ON "returns" ("created_by_id");--> statement-breakpoint
CREATE INDEX "stock_entries_return_id_index" ON "stock_entries" ("return_id");--> statement-breakpoint
ALTER TABLE "return_lines" ADD CONSTRAINT "return_lines_return_id_returns_id_fkey" FOREIGN KEY ("return_id") REFERENCES "returns"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "return_lines" ADD CONSTRAINT "return_lines_sale_line_id_sale_lines_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_lines"("id");--> statement-breakpoint
ALTER TABLE "returns" ADD CONSTRAINT "returns_sale_id_sales_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id");--> statement-breakpoint
ALTER TABLE "returns" ADD CONSTRAINT "returns_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id");--> statement-breakpoint
ALTER TABLE "returns" ADD CONSTRAINT "returns_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_return_id_returns_id_fkey" FOREIGN KEY ("return_id") REFERENCES "returns"("id");