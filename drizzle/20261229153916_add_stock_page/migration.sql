-- Adds the stock entries screen to the sidebar, below Items.
-- No role gets it yet, so only super admins see it until they add it to a role.
INSERT INTO "sections" ("name", "position")
SELECT 'Inventory', coalesce(max("position"), 0) + 1 FROM "sections"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "pages" ("name", "route", "icon", "section_id", "position")
SELECT 'Stock Entries', '/stock', 'list', s."id", (SELECT coalesce(max("position"), 0) + 1 FROM "pages")
FROM "sections" s
WHERE s."name" = 'Inventory'
ON CONFLICT DO NOTHING;
