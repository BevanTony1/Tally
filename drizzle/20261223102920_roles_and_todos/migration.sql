CREATE TABLE "todos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "todos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role" varchar(50) DEFAULT 'member' NOT NULL;--> statement-breakpoint
CREATE INDEX "todos_user_id_index" ON "todos" ("user_id");--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Everyone could manage everything until now, so existing users keep that
UPDATE "users" SET "role" = 'admin';
--> statement-breakpoint
-- Adds the users screen to the sidebar, next to the sections screen if there is one
INSERT INTO "pages" ("name", "route", "icon", "section_id", "position")
SELECT 'User', '/user', 'users', s."id", (SELECT coalesce(max("position"), 0) + 1 FROM "pages")
FROM "sections" s
ORDER BY s."id" = (SELECT "section_id" FROM "pages" WHERE "route" = '/section') DESC NULLS LAST, s."position", s."id"
LIMIT 1
ON CONFLICT DO NOTHING;
