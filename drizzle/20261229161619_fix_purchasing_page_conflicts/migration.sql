-- For databases that already had a page of their own where the app now has a screen, or with the name of one.
-- Does nothing in others.
DO $$
DECLARE
	-- When the app's own pages were added. Not recorded yet when that happens together with this.
	seeded_at timestamptz := coalesce((SELECT "applied_at" FROM "drizzle"."__drizzle_migrations" WHERE "name" = '20261229154507_add_purchasing_pages'), now());
	base text;
	builtin record;
	moving record;
	new_route text;
	copy int;
	suffix int;
	free_name text;
BEGIN
	-- Older pages at these routes, or one level below, can't be opened there anymore. They move to a free route
	-- like /supplier-2. Their entries and the roles that can open them go along, because those go by id. Otherwise those
	-- roles would get the app's screen without anyone choosing that.
	FOREACH base IN ARRAY ARRAY['/supplier', '/purchase', '/receiving'] LOOP
		IF EXISTS (SELECT 1 FROM "pages" WHERE "route" ~ ('^' || base || '(/[^/]+)?$') AND "created_at" < seeded_at) THEN
			suffix := 2;
			WHILE EXISTS (SELECT 1 FROM "pages" WHERE "route" ~ ('^' || base || '-' || suffix || '(/|$)')) LOOP
				suffix := suffix + 1;
			END LOOP;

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

	-- The app's own pages were skipped when their route or name was taken. They get a name like "Suppliers 2" if it
	-- still is. No role gets them.
	FOR builtin IN
		SELECT * FROM (VALUES ('Suppliers', '/supplier', 'users'), ('Purchase Orders', '/purchase', 'cart'), ('Receiving', '/receiving', 'truck')) AS v("name", "route", "icon")
		WHERE NOT EXISTS (SELECT 1 FROM "pages" p WHERE p."route" = v."route")
	LOOP
		free_name := builtin."name";
		suffix := 2;
		WHILE EXISTS (SELECT 1 FROM "pages" WHERE "name" = free_name) LOOP
			free_name := builtin."name" || ' ' || suffix;
			suffix := suffix + 1;
		END LOOP;

		INSERT INTO "pages" ("name", "route", "icon", "section_id", "position")
		SELECT free_name, builtin."route", builtin."icon", s."id", (SELECT coalesce(max("position"), 0) + 1 FROM "pages")
		FROM "sections" s
		ORDER BY s."name" = 'Purchasing' DESC, s."position", s."id"
		LIMIT 1;
	END LOOP;
END $$;
