ALTER TABLE "todos" RENAME COLUMN "name" TO "subject";--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "description" text DEFAULT '' NOT NULL;