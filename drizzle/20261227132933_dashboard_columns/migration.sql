CREATE TABLE "dashboard_settings" (
	"id" integer PRIMARY KEY DEFAULT 1,
	"columns" integer DEFAULT 2 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dashboard_settings_one_row" CHECK ("id" = 1)
);
--> statement-breakpoint
ALTER TABLE "dashboard_sections" ADD COLUMN "width" integer DEFAULT 1 NOT NULL;