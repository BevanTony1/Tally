-- Only the name people see, the app finds this role by its key
UPDATE "roles" SET "name" = 'Administrator', "updated_at" = now() WHERE "key" = 'super_admin';
