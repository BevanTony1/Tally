ALTER TABLE "todos" ADD COLUMN "due_date" date;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "priority" varchar(50) DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "todo_order" varchar(50) DEFAULT 'newest' NOT NULL;