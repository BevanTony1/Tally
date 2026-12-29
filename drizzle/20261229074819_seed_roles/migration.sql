-- The roles that were fixed until now. The two with a key are the ones the app itself needs.
INSERT INTO "roles" ("name", "key") VALUES ('Super admin', 'super_admin'), ('Admin', NULL), ('Member', 'member');
--> statement-breakpoint
UPDATE "users" SET "role_id" = r."id"
FROM "roles" r
WHERE r."name" = CASE "users"."role" WHEN 'super_admin' THEN 'Super admin' WHEN 'admin' THEN 'Admin' WHEN 'member' THEN 'Member' END;
--> statement-breakpoint
-- Adds the roles screen to the sidebar, next to the users screen if there is one. The pages screen too when it isn't
-- there yet, because a role can only manage pages when that page was added to it.
INSERT INTO "pages" ("name", "route", "icon", "section_id", "position")
SELECT v."name", v."route", v."icon", s."id", (SELECT coalesce(max("position"), 0) FROM "pages") + v."position"
FROM (VALUES (1, 'Page', '/page', 'file'), (2, 'Roles', '/role', 'users')) AS v("position", "name", "route", "icon")
CROSS JOIN (
	SELECT "id" FROM "sections"
	ORDER BY "id" = (SELECT "section_id" FROM "pages" WHERE "route" = '/user') DESC NULLS LAST, "position", "id"
	LIMIT 1
) s
ORDER BY v."position"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Everyone keeps what they could do: members open every page and add entries, admins also edit and delete them and manage pages.
-- Todos and managing pages have no separate settings.
INSERT INTO "role_pages" ("role_id", "page_id", "can_create", "can_edit", "can_delete")
SELECT r."id", p."id", s."has_actions", s."has_actions" AND r."name" = 'Admin', s."has_actions" AND r."name" = 'Admin'
FROM "roles" r
CROSS JOIN "pages" p
CROSS JOIN LATERAL (SELECT p."route" NOT IN ('/todo', '/page') AS "has_actions") s
WHERE (r."name" = 'Admin' OR r."name" = 'Member' AND p."route" <> '/page')
	AND p."route" NOT IN ('/dashboard', '/user', '/role');
