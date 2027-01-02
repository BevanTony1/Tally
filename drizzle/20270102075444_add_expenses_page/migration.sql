-- What small businesses usually spend on. These can be renamed and deleted in the app.
INSERT INTO "expense_categories" ("name")
VALUES ('Rent'), ('Electricity'), ('Water'), ('Internet and phone'), ('Salaries'), ('Repairs'), ('Transport'), ('Other');
--> statement-breakpoint
-- Adds Expenses to the section Purchasing.
-- No role gets it yet, so only super admins see it until they add it to a role.
DO $$
DECLARE
	builtin record;
	moving record;
	new_route text;
	copy int;
	suffix int;
	free_name text;
BEGIN
	FOR builtin IN
		-- pattern is what can't be opened anymore: the route itself, and one level below it for the screens there
		SELECT * FROM (VALUES
			(1, 'Expenses', '/expense', '^/expense(/[^/]+)?$', 'cash', 'multiple', 'Purchasing')
		) AS v("place", "name", "route", "pattern", "icon", "type", "section")
		ORDER BY v."place"
	LOOP
		-- Pages that someone made at these routes move to a free one like /expense-2. Their entries and the roles that can
		-- open them go along, because those go by id. Otherwise those roles would get the app's screen.
		IF EXISTS (SELECT 1 FROM "pages" WHERE "route" ~ builtin."pattern") THEN
			suffix := 2;
			WHILE EXISTS (SELECT 1 FROM "pages" WHERE "route" ~ ('^' || builtin."route" || '-' || suffix || '(/|$)')) LOOP
				suffix := suffix + 1;
			END LOOP;

			FOR moving IN
				SELECT "id", builtin."route" || '-' || suffix || substr("route", length(builtin."route") + 1) AS "route" FROM "pages"
				WHERE "route" ~ builtin."pattern"
				ORDER BY "id"
			LOOP
				-- A route has room for 255 characters, so the end of a longer one is cut off. A number keeps those apart.
				new_route := left(moving."route", 255);
				copy := 2;
				WHILE EXISTS (SELECT 1 FROM "pages" WHERE "route" = new_route) LOOP
					new_route := left(moving."route", 254 - length(copy::text)) || '-' || copy;
					copy := copy + 1;
				END LOOP;
				UPDATE "pages" SET "route" = new_route, "updated_at" = now() WHERE "id" = moving."id";
			END LOOP;
		END IF;

		free_name := builtin."name";
		suffix := 2;
		WHILE EXISTS (SELECT 1 FROM "pages" WHERE "name" = free_name) LOOP
			free_name := builtin."name" || ' ' || suffix;
			suffix := suffix + 1;
		END LOOP;

		-- In the first section when there is none with this name anymore
		INSERT INTO "pages" ("name", "route", "icon", "type", "section_id", "position")
		SELECT free_name, builtin."route", builtin."icon", builtin."type", s."id", (SELECT coalesce(max("position"), 0) + 1 FROM "pages")
		FROM "sections" s
		ORDER BY s."name" = builtin."section" DESC, s."position", s."id"
		LIMIT 1;
	END LOOP;
END $$;
