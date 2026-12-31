CREATE TABLE "cash_movements" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "cash_movements_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"movement_key" uuid NOT NULL UNIQUE,
	"shift_id" integer NOT NULL,
	"amount" numeric(14,2) NOT NULL,
	"reason" varchar(255) NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shifts" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shifts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"shift_key" uuid NOT NULL UNIQUE,
	"location_id" integer NOT NULL,
	"starting_amount" numeric(14,2) NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by_id" integer,
	"counted_amount" numeric(14,2),
	"expected_amount" numeric(30,2),
	"note" varchar(255) DEFAULT '' NOT NULL,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "returns" ADD COLUMN "shift_id" integer;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "shift_id" integer;--> statement-breakpoint
CREATE INDEX "cash_movements_shift_id_index" ON "cash_movements" ("shift_id");--> statement-breakpoint
CREATE INDEX "cash_movements_created_by_id_index" ON "cash_movements" ("created_by_id");--> statement-breakpoint
CREATE INDEX "returns_shift_id_index" ON "returns" ("shift_id");--> statement-breakpoint
CREATE INDEX "sales_shift_id_index" ON "sales" ("shift_id");--> statement-breakpoint
CREATE UNIQUE INDEX "shifts_one_open" ON "shifts" ("created_by_id") WHERE "closed_at" is null;--> statement-breakpoint
CREATE INDEX "shifts_created_by_id_index" ON "shifts" ("created_by_id");--> statement-breakpoint
CREATE INDEX "shifts_location_id_index" ON "shifts" ("location_id");--> statement-breakpoint
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_shift_id_shifts_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id");--> statement-breakpoint
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "returns" ADD CONSTRAINT "returns_shift_id_shifts_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id");--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_shift_id_shifts_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id");--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id");--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_closed_by_id_users_id_fkey" FOREIGN KEY ("closed_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_created_by_id_users_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL;