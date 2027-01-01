CREATE TABLE "bill_payments" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bill_payments_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"payment_key" uuid NOT NULL UNIQUE,
	"bill_id" integer NOT NULL,
	"date" date NOT NULL,
	"amount" numeric(14,2) NOT NULL,
	"method" varchar(50) NOT NULL,
	"note" varchar(255) DEFAULT '' NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bill_receipts" (
	"receipt_id" integer PRIMARY KEY,
	"bill_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supplier_bills" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "supplier_bills_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"bill_key" uuid NOT NULL UNIQUE,
	"supplier_id" integer NOT NULL,
	"number" varchar(100) DEFAULT '' NOT NULL,
	"bill_date" date NOT NULL,
	"due_date" date NOT NULL,
	"amount" numeric(14,2) NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "suppliers" ADD COLUMN "payment_terms" integer;--> statement-breakpoint
CREATE INDEX "bill_payments_bill_id_index" ON "bill_payments" ("bill_id");--> statement-breakpoint
CREATE INDEX "bill_payments_created_by_id_index" ON "bill_payments" ("created_by_id");--> statement-breakpoint
CREATE INDEX "bill_receipts_bill_id_index" ON "bill_receipts" ("bill_id");--> statement-breakpoint
CREATE UNIQUE INDEX "supplier_bills_number" ON "supplier_bills" ("supplier_id",lower("number")) WHERE "number" <> '';--> statement-breakpoint
CREATE INDEX "supplier_bills_created_by_id_index" ON "supplier_bills" ("created_by_id");--> statement-breakpoint
ALTER TABLE "bill_payments" ADD CONSTRAINT "bill_payments_bill_id_supplier_bills_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "supplier_bills"("id");--> statement-breakpoint
ALTER TABLE "bill_payments" ADD CONSTRAINT "bill_payments_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "bill_receipts" ADD CONSTRAINT "bill_receipts_receipt_id_receipts_id_fkey" FOREIGN KEY ("receipt_id") REFERENCES "receipts"("id");--> statement-breakpoint
ALTER TABLE "bill_receipts" ADD CONSTRAINT "bill_receipts_bill_id_supplier_bills_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "supplier_bills"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id");--> statement-breakpoint
ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;