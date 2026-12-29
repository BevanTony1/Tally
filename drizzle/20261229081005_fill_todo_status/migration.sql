-- Every todo starts as "todo", so only the done ones need their status
UPDATE "todos" SET "status" = 'done' WHERE "done";
