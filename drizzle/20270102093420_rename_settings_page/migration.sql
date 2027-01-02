-- Renames Settings to General Setting, so it isn't called the same as its section in the sidebar.
-- Leaves it alone when someone gave it another name, or when another page already has this one.
UPDATE "pages" SET "name" = 'General Setting', "updated_at" = now()
WHERE "route" = '/settings' AND "name" = 'Settings'
AND NOT EXISTS (SELECT 1 FROM "pages" WHERE "name" = 'General Setting');
