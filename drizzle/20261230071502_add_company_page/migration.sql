-- Adds Company Settings to the section Settings, next to Accounting Settings.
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
		-- pattern is what can't be opened anymore: only the route itself, there are no screens below it
		SELECT * FROM (VALUES
			(1, 'Company Settings', '/company', '^/company$', 'home', 'single', 'Settings')
		) AS v("place", "name", "route", "pattern", "icon", "type", "section")
		ORDER BY v."place"
	LOOP
		-- Pages that someone made at these routes move to a free one like /company-2. Their entries and the roles that can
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
--> statement-breakpoint
-- The app finds these by their key, see app/lib/company-options.ts
INSERT INTO "fields" ("page_id", "label", "type", "required", "options", "key", "position")
SELECT p."id", v."label", v."type", v."required", v."options"::jsonb, v."key", v."position"
FROM "pages" p
CROSS JOIN (VALUES
	('Business name', 'text', true, '[]', 'company_name', 1),
	('Currency', 'select', true, '["PHP - Philippine peso", "USD - US dollar", "EUR - Euro", "GBP - British pound", "AUD - Australian dollar", "CAD - Canadian dollar", "SGD - Singapore dollar", "HKD - Hong Kong dollar", "MYR - Malaysian ringgit", "THB - Thai baht", "IDR - Indonesian rupiah", "AED - UAE dirham"]', 'company_currency', 2),
	('Phone', 'text', false, '[]', 'company_phone', 3),
	('Email', 'text', false, '[]', 'company_email', 4),
	('Tax number', 'text', false, '[]', 'company_tax_number', 5),
	('Logo', 'image', false, '[]', 'company_logo', 6),
	('Address', 'textarea', false, '[]', 'company_address', 7)
) AS v("label", "type", "required", "options", "key", "position")
WHERE p."route" = '/company';
