ALTER TABLE "pages" ADD COLUMN "icon" varchar(50) DEFAULT 'list' NOT NULL;
--> statement-breakpoint
UPDATE "pages" SET "icon" = 'computer' WHERE "route" = '/dashboard';
--> statement-breakpoint
UPDATE "pages" SET "icon" = 'settings' WHERE "route" = '/settings';
