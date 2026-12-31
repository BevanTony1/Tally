-- Adds Receipt text at the end of Company Settings, which is printed at the bottom of receipts.
-- The app finds it by its key, see app/lib/company-options.ts
DO $$
DECLARE
	company record;
	free_label text;
	suffix int;
BEGIN
	FOR company IN SELECT "id" FROM "pages" WHERE "route" = '/company' LOOP
		-- Labels are unique on a page, and someone can have added a field with this one
		free_label := 'Receipt text';
		suffix := 2;
		WHILE EXISTS (SELECT 1 FROM "fields" WHERE "page_id" = company."id" AND "label" = free_label) LOOP
			free_label := 'Receipt text ' || suffix;
			suffix := suffix + 1;
		END LOOP;

		INSERT INTO "fields" ("page_id", "label", "type", "required", "key", "position")
		VALUES (company."id", free_label, 'textarea', false, 'company_receipt_text', (SELECT coalesce(max("position"), 0) + 1 FROM "fields" WHERE "page_id" = company."id"));
	END LOOP;
END $$;
