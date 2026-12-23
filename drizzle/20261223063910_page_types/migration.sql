ALTER TABLE "pages" ADD COLUMN "type" varchar(50) DEFAULT 'multiple' NOT NULL;
--> statement-breakpoint
UPDATE "pages" SET "type" = 'single' WHERE "route" = '/settings';
