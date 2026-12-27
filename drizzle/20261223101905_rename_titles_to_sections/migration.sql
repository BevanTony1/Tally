ALTER TABLE "titles" RENAME TO "sections";--> statement-breakpoint
ALTER TABLE "pages" RENAME COLUMN "title_id" TO "section_id";--> statement-breakpoint
-- Adds the sections screen to the sidebar, next to the pages screen if there is one
INSERT INTO "pages" ("name", "route", "section_id", "position")
SELECT 'Section', '/section', s."id", (SELECT coalesce(max("position"), 0) + 1 FROM "pages")
FROM "sections" s
ORDER BY s."id" = (SELECT "section_id" FROM "pages" WHERE "route" = '/page') DESC NULLS LAST, s."position", s."id"
LIMIT 1
ON CONFLICT DO NOTHING;
