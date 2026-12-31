ALTER TABLE "dashboard_sections" DROP CONSTRAINT "dashboard_sections_page_id_key";--> statement-breakpoint
ALTER TABLE "dashboard_sections" ADD COLUMN "figure" varchar(50) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "dashboard_sections" ADD CONSTRAINT "dashboard_sections_page_id_figure_unique" UNIQUE("page_id","figure");