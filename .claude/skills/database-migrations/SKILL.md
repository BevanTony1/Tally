---
name: database-migrations
description: Check whether the database needs a migration, and generate, review and apply it safely. Use whenever db/schema.ts or code that depends on new or renamed tables or columns was changed, after pulling or switching branches, before calling such work done, or when the app fails with a missing table or column ("relation does not exist", "column does not exist").
---

# Database migrations

Code that expects a table or column the database doesn't have breaks the app. Two things can be missing: the migration file, or applying it. Check both.

## 1. Does the schema have a migration?

```bash
npx drizzle-kit generate --name <what_changed>
```

If it reports no changes, there is nothing to generate. Otherwise, review the new SQL in `drizzle/` using the "Database schema changes" rules in `AGENTS.md`: renames, existing rows, and never editing an applied migration.

## 2. Does the database have every migration?

```bash
node .claude/skills/database-migrations/scripts/pending.mjs
```

It only reads, so it is safe to run at any time. `drizzle-kit check` doesn't answer this, it only validates the files.

- **Up to date**: nothing to apply.
- **Pending**: go to step 3.
- **Applied, but not in drizzle/**: the database is ahead, usually because of another branch. Tell the user, and don't try to undo it.
  Names from before `20261211152546`, the first migration in `drizzle/`, are leftovers from early development and can be ignored.
- **Could not check**: say so, with the reason. Don't report the database as up to date.

## 3. Apply it

`migrate` applies everything that is pending, so read the SQL of every pending migration, not only the new one.

**Apply without asking** when all of them are safe and the database is local:

- Safe means it only adds: new tables (with their own keys and constraints), new indexes that aren't unique, or new columns that are nullable or have a default.
- Local means that `pending.mjs` says `Database: local`. It checks the host that is really connected to. Don't go by the text of `DATABASE_URL`, because a `?host=` in it replaces the host. Don't print the URL either, because it contains the password.

**After a PR was merged**, also apply the ones that aren't only adding, without asking, when the database is local and no migration can lose data. Step 8 of the `coderabbit-review` skill says how, and when to stop.

**Ask first** in every other case, or when not sure. For example: dropping, renaming or changing the type of something, adding a constraint or unique index to an existing table, `INSERT`, `UPDATE` or `DELETE`, or a database that isn't local. Say which migrations are pending, what they change, whether they touch existing data, and what breaks until they are applied. A yes covers only the migrations you named.

Then run `npx drizzle-kit migrate` and step 2 again. Only call it applied when it says "Up to date", and tell the user what was applied. If it fails, show the error and stop.

To test code before the user agrees, use a throwaway database, not theirs.

## When finishing the work

End with the state of the database: no migration needed, applied, or pending. Commit the migration folder together with the code that needs it. Every other database the app runs on needs `npx drizzle-kit migrate` too.
