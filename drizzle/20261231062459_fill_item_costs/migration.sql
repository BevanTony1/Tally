-- Goes through the history in the order it was recorded, and follows it first in, first out, like the app does from now on.
-- Only fills in the new columns and tables. Fails without changing anything when the stock doesn't match its history.
DO $$
DECLARE
	entry record;
	piece record;
	entry_cost numeric(12, 2);
	missing numeric;
	part numeric;
BEGIN
	-- Nothing can come in or go out meanwhile
	LOCK TABLE "stock_entries" IN SHARE ROW EXCLUSIVE MODE;

	-- What each delivery says an item costs, with its stock entry. Stock can be turned on later, but not off once there are entries.
	-- So the deliveries without an entry came before all the others, and those follow the order of their entries. A time isn't enough, because it is from when saving started.
	CREATE TEMPORARY TABLE "item_deliveries" ON COMMIT DROP AS
	SELECT ol."item_id", ol."cost", d."id" AS "receipt_id", d."date", d."created_at", e."id" AS "entry_id"
	FROM "receipt_lines" rl JOIN "receipts" d ON d."id" = rl."receipt_id" JOIN "purchase_order_lines" ol ON ol."id" = rl."order_line_id"
	LEFT JOIN "stock_entries" e ON e."receipt_id" = d."id" AND e."item_id" = ol."item_id";
	CREATE INDEX ON "item_deliveries" ("item_id");
	CREATE INDEX ON "item_deliveries" ("entry_id");

	FOR entry IN SELECT * FROM "stock_entries" ORDER BY "id" LOOP
		IF entry."type" IN ('opening', 'in', 'receipt', 'count_in') THEN
			IF entry."type" = 'receipt' THEN
				SELECT d."cost" INTO entry_cost FROM "item_deliveries" d WHERE d."entry_id" = entry."id";
			ELSE
				-- What the newest delivery before it says, or else the first one after it
				entry_cost := coalesce((
					SELECT d."cost" FROM "item_deliveries" d WHERE d."item_id" = entry."item_id" AND (d."entry_id" IS NULL OR d."entry_id" < entry."id")
					ORDER BY d."date" DESC, d."entry_id" DESC NULLS LAST, d."receipt_id" DESC LIMIT 1
				), (
					SELECT d."cost" FROM "item_deliveries" d WHERE d."item_id" = entry."item_id" ORDER BY d."entry_id" LIMIT 1
				));
			END IF;
			INSERT INTO "stock_batches" ("entry_id", "item_id", "cost") VALUES (entry."id", entry."item_id", entry_cost);
			INSERT INTO "stock_batch_lines" ("entry_id", "batch_id", "quantity") VALUES (entry."id", entry."id", entry."quantity");
		ELSE
			missing := abs(entry."quantity");
			-- Only one of these three has something, and each has its own order
			FOR piece IN
				-- What was moved out goes in the other location
				SELECT l."batch_id", -l."quantity" AS "quantity", row_number() OVER (ORDER BY l."batch_id") AS "place"
				FROM "stock_entries" m JOIN "stock_batch_lines" l ON l."entry_id" = m."id"
				WHERE entry."type" = 'transfer_in' AND m."type" = 'transfer_out' AND m."transfer_id" = entry."transfer_id" AND m."item_id" = entry."item_id"
				UNION ALL
				-- What comes back is what the sale took last, without what came back before
				SELECT l."batch_id", -sum(l."quantity"), row_number() OVER (ORDER BY o."date" DESC, l."batch_id" DESC)
				FROM "stock_entries" e JOIN "stock_batch_lines" l ON l."entry_id" = e."id" JOIN "stock_entries" o ON o."id" = l."batch_id"
				WHERE entry."type" = 'return' AND e."item_id" = entry."item_id" AND (
					e."sale_id" = (SELECT r."sale_id" FROM "returns" r WHERE r."id" = entry."return_id")
					OR e."return_id" IN (SELECT r."id" FROM "returns" r WHERE r."sale_id" = (SELECT s."sale_id" FROM "returns" s WHERE s."id" = entry."return_id"))
				)
				GROUP BY l."batch_id", o."date" HAVING sum(l."quantity") < 0
				UNION ALL
				-- What came in first at the location goes out first
				SELECT b."entry_id", sum(l."quantity"), row_number() OVER (ORDER BY o."date", b."entry_id")
				FROM "stock_batches" b JOIN "stock_entries" o ON o."id" = b."entry_id"
				JOIN "stock_batch_lines" l ON l."batch_id" = b."entry_id" JOIN "stock_entries" e ON e."id" = l."entry_id"
				WHERE entry."quantity" < 0 AND b."item_id" = entry."item_id" AND e."location_id" = entry."location_id"
				GROUP BY b."entry_id", o."date" HAVING sum(l."quantity") > 0
				ORDER BY "place"
			LOOP
				EXIT WHEN missing = 0;
				part := least(piece."quantity", missing);
				INSERT INTO "stock_batch_lines" ("entry_id", "batch_id", "quantity") VALUES (entry."id", piece."batch_id", sign(entry."quantity") * part);
				missing := missing - part;
			END LOOP;
			IF missing <> 0 THEN
				RAISE EXCEPTION 'Stock entry % does not match what came in before it', entry."id";
			END IF;
		END IF;
	END LOOP;

	-- The newest delivery says what an item costs now
	UPDATE "items" i SET "cost" = (
		SELECT d."cost" FROM "item_deliveries" d WHERE d."item_id" = i."id" ORDER BY d."date" DESC, d."entry_id" DESC NULLS LAST, d."receipt_id" DESC LIMIT 1
	);

	-- What was sold without stock follows the same rule. It was sold before there were entries, so only deliveries without one can be before it.
	-- Between those only the time says which was first.
	UPDATE "sale_lines" sl SET "cost" = coalesce((
		SELECT d."cost" FROM "item_deliveries" d WHERE d."item_id" = sl."item_id" AND d."entry_id" IS NULL AND d."created_at" <= sl."created_at"
		ORDER BY d."date" DESC, d."receipt_id" DESC LIMIT 1
	), (
		SELECT d."cost" FROM "item_deliveries" d WHERE d."item_id" = sl."item_id" ORDER BY d."entry_id" NULLS FIRST, d."receipt_id" LIMIT 1
	)) WHERE NOT EXISTS (SELECT 1 FROM "stock_entries" e WHERE e."sale_id" = sl."sale_id" AND e."item_id" = sl."item_id");
END $$;
