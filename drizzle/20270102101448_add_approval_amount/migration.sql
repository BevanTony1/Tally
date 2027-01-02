-- Adds Orders above this need approval at the end of Accounting Settings.
-- The app finds it by its key, see app/lib/approval-options.ts. Empty until someone fills it in, and then no order needs approval.
DO $$
DECLARE
	settings record;
	free_label text;
	suffix int;
BEGIN
	FOR settings IN SELECT "id" FROM "pages" WHERE "route" = '/accounting' LOOP
		-- Labels are unique on a page, and someone can have added a field with this one
		free_label := 'Orders above this need approval';
		suffix := 2;
		WHILE EXISTS (SELECT 1 FROM "fields" WHERE "page_id" = settings."id" AND "label" = free_label) LOOP
			free_label := 'Orders above this need approval ' || suffix;
			suffix := suffix + 1;
		END LOOP;

		INSERT INTO "fields" ("page_id", "label", "type", "required", "key", "position")
		VALUES (settings."id", free_label, 'number', false, 'approval_amount', (SELECT coalesce(max("position"), 0) + 1 FROM "fields" WHERE "page_id" = settings."id"));
	END LOOP;
END $$;
