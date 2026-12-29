-- For databases that already had a page of their own where the app now has a screen, or with the name of one.
-- Does nothing in others.
DO $$
DECLARE
	seeded_at timestamptz := (SELECT "created_at" FROM "roles" WHERE "key" = 'super_admin');
	base text;
	builtin record;
	moving record;
	new_route text;
	copy int;
	suffix int;
	free_name text;
	new_id int;
BEGIN
	-- Pages from before the roles at /item or /role, or one level below, can't be opened there anymore. They move
	-- to a free route like /item-2. Their entries and the roles that can open them go along, because those go by id.
	FOREACH base IN ARRAY ARRAY['/item', '/role'] LOOP
		IF EXISTS (SELECT 1 FROM "pages" WHERE "route" ~ ('^' || base || '(/[^/]+)?$') AND "created_at" < seeded_at) THEN
			suffix := 2;
			WHILE EXISTS (SELECT 1 FROM "pages" WHERE "route" ~ ('^' || base || '-' || suffix || '(/|$)')) LOOP
				suffix := suffix + 1;
			END LOOP;

			-- No role got the page at /role, so give it what the other pages got
			INSERT INTO "role_pages" ("role_id", "page_id", "can_create", "can_edit", "can_delete")
			SELECT r."id", p."id", true, r."key" IS NULL, r."key" IS NULL
			FROM "roles" r CROSS JOIN "pages" p
			WHERE (r."key" = 'member' OR r."key" IS NULL AND r."name" = 'Admin')
				AND base = '/role' AND p."route" = base AND p."created_at" < seeded_at
			ON CONFLICT DO NOTHING;

			-- A route has room for 255 characters, so the end of a longer one is cut off. A number keeps those apart.
			FOR moving IN
				SELECT "id", base || '-' || suffix || substr("route", length(base) + 1) AS "route" FROM "pages"
				WHERE "route" ~ ('^' || base || '(/[^/]+)?$') AND "created_at" < seeded_at
				ORDER BY "id"
			LOOP
				new_route := left(moving."route", 255);
				copy := 2;
				WHILE EXISTS (SELECT 1 FROM "pages" WHERE "route" = new_route) LOOP
					new_route := left(moving."route", 254 - length(copy::text)) || '-' || copy;
					copy := copy + 1;
				END LOOP;
				UPDATE "pages" SET "route" = new_route, "updated_at" = now() WHERE "id" = moving."id";
			END LOOP;
		END IF;
	END LOOP;

	-- The app's own pages were skipped when their route or name was taken. They get a name like "Items 2" if it still is.
	FOR builtin IN
		SELECT * FROM (VALUES ('Page', '/page', 'file'), ('Roles', '/role', 'users'), ('Items', '/item', 'box')) AS v("name", "route", "icon")
		WHERE NOT EXISTS (SELECT 1 FROM "pages" p WHERE p."route" = v."route")
	LOOP
		free_name := builtin."name";
		suffix := 2;
		WHILE EXISTS (SELECT 1 FROM "pages" WHERE "name" = free_name) LOOP
			free_name := builtin."name" || ' ' || suffix;
			suffix := suffix + 1;
		END LOOP;

		new_id := NULL;
		INSERT INTO "pages" ("name", "route", "icon", "section_id", "position")
		SELECT free_name, builtin."route", builtin."icon", s."id", (SELECT coalesce(max("position"), 0) + 1 FROM "pages")
		FROM "sections" s
		ORDER BY builtin."route" = '/item' AND s."name" = 'Inventory' DESC,
			s."id" = (SELECT "section_id" FROM "pages" WHERE "route" = '/user') DESC NULLS LAST, s."position", s."id"
		LIMIT 1
		RETURNING "id" INTO new_id;

		-- Admins could manage pages before there were roles
		IF builtin."route" = '/page' AND new_id IS NOT NULL THEN
			INSERT INTO "role_pages" ("role_id", "page_id")
			SELECT "id", new_id FROM "roles" WHERE "key" IS NULL AND "name" = 'Admin';
		END IF;
	END LOOP;
END $$;
