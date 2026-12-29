-- Adds the items screen to the sidebar, in a section of its own.
-- No role gets it yet, so only super admins see it until they add it to a role.
INSERT INTO "sections" ("name", "position")
SELECT 'Inventory', coalesce(max("position"), 0) + 1 FROM "sections"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "pages" ("name", "route", "icon", "section_id", "position")
SELECT 'Items', '/item', 'box', s."id", (SELECT coalesce(max("position"), 0) + 1 FROM "pages")
FROM "sections" s
WHERE s."name" = 'Inventory'
ON CONFLICT DO NOTHING;
