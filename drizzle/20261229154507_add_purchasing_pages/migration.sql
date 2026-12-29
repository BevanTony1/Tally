-- Adds the screens for buying to the sidebar, in a section of their own.
-- No role gets them yet, so only super admins see them until they add them to a role.
INSERT INTO "sections" ("name", "position")
SELECT 'Purchasing', coalesce(max("position"), 0) + 1 FROM "sections"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "pages" ("name", "route", "icon", "section_id", "position")
SELECT v."name", v."route", v."icon", s."id", (SELECT coalesce(max("position"), 0) FROM "pages") + v."place"
FROM "sections" s
CROSS JOIN (VALUES ('Suppliers', '/supplier', 'users', 1), ('Purchase Orders', '/purchase', 'cart', 2), ('Receiving', '/receiving', 'truck', 3)) AS v("name", "route", "icon", "place")
WHERE s."name" = 'Purchasing'
ON CONFLICT DO NOTHING;
