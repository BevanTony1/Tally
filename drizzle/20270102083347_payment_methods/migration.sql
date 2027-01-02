CREATE TABLE "payment_methods" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "payment_methods_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"key" varchar(50) NOT NULL UNIQUE,
	"name" varchar(255) NOT NULL,
	"for_sales" boolean DEFAULT true NOT NULL,
	"for_purchases" boolean DEFAULT true NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sale_payments" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sale_payments_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"sale_id" integer NOT NULL,
	"method" varchar(50) NOT NULL,
	"amount" numeric(30,2) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sale_payments_sale_id_method_unique" UNIQUE("sale_id","method"),
	CONSTRAINT "sale_payments_amount_check" CHECK ("amount" >= 0)
);
--> statement-breakpoint
ALTER TABLE "sales" ALTER COLUMN "payment_method" DROP NOT NULL;--> statement-breakpoint
-- The methods there were before, with the keys that are saved already. Customers couldn't pay by check.
INSERT INTO "payment_methods" ("key", "name", "for_sales", "for_purchases")
VALUES ('cash', 'Cash', true, true), ('card', 'Card', true, true), ('ewallet', 'E-wallet', true, true), ('bank', 'Bank transfer', true, true), ('check', 'Check', false, true);
--> statement-breakpoint
-- Every sale until now was paid with one method
INSERT INTO "sale_payments" ("sale_id", "method", "amount", "created_at", "updated_at")
SELECT "id", "payment_method", "total", "created_at", "created_at" FROM "sales" ORDER BY "id";
--> statement-breakpoint
CREATE INDEX "bill_payments_method_index" ON "bill_payments" ("method");--> statement-breakpoint
CREATE INDEX "expenses_method_index" ON "expenses" ("method");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_methods_name" ON "payment_methods" (lower("name"));--> statement-breakpoint
CREATE INDEX "payment_methods_created_by_id_index" ON "payment_methods" ("created_by_id");--> statement-breakpoint
CREATE INDEX "returns_refund_method_index" ON "returns" ("refund_method");--> statement-breakpoint
CREATE INDEX "sale_payments_method_index" ON "sale_payments" ("method");--> statement-breakpoint
ALTER TABLE "bill_payments" ADD CONSTRAINT "bill_payments_method_payment_methods_key_fkey" FOREIGN KEY ("method") REFERENCES "payment_methods"("key");--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_method_payment_methods_key_fkey" FOREIGN KEY ("method") REFERENCES "payment_methods"("key");--> statement-breakpoint
ALTER TABLE "payment_methods" ADD CONSTRAINT "payment_methods_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "returns" ADD CONSTRAINT "returns_refund_method_payment_methods_key_fkey" FOREIGN KEY ("refund_method") REFERENCES "payment_methods"("key");--> statement-breakpoint
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_sale_id_sales_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_method_payment_methods_key_fkey" FOREIGN KEY ("method") REFERENCES "payment_methods"("key");