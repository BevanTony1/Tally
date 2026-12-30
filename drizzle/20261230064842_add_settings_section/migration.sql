-- Gives the pages with settings a section of their own at the end of the sidebar.
-- Pages that someone already moved out of Application stay where they are.
INSERT INTO "sections" ("name", "position")
SELECT 'Settings', coalesce(max("position"), 0) + 1 FROM "sections"
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
UPDATE "pages" SET "section_id" = (SELECT "id" FROM "sections" WHERE "name" = 'Settings'), "updated_at" = now()
WHERE "route" IN ('/settings', '/accounting') AND "section_id" = (SELECT "id" FROM "sections" WHERE "name" = 'Application');
