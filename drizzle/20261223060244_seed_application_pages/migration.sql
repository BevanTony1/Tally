INSERT INTO "titles" ("name") VALUES ('Application') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "pages" ("name", "route", "title_id")
SELECT v."name", v."route", t."id"
FROM (VALUES (1, 'Dashboard', '/dashboard'), (2, 'Todo', '/todo'), (3, 'Settings', '/settings')) AS v("position", "name", "route")
JOIN "titles" t ON t."name" = 'Application'
ORDER BY v."position"
ON CONFLICT DO NOTHING;
