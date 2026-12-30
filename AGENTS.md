<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

## UI components

Always build UI with shadcn components. Use the ones in `components/ui/`, and when one is missing, add it with `npx shadcn add <name>` instead of writing it by hand or using a plain HTML control. Only build a custom component when shadcn has nothing that fits, and compose it from shadcn components where possible.

## Database schema changes

Whenever a change touches `db/schema.ts`, or code that depends on new or renamed tables or columns, check whether a migration is needed before calling the work done. Code that expects a schema the database doesn't have breaks the app.

1. Run `npx drizzle-kit generate --name <what_changed>`. If it reports no changes, no migration is needed.
2. Read the generated SQL in `drizzle/`. A rename must be `RENAME`, not a drop and a create, which loses data. When the generator asks whether something was renamed, answer with `--hints-file` (see `node_modules/drizzle-kit/skills/drizzle/hints.md`).
3. Make sure it works with the rows that already exist: a new required column needs a default, or the migration has to fill it in.
4. Never edit a migration that was already applied. Add a new one instead.
5. Apply it with `npx drizzle-kit migrate`, then check that it worked. The app can break until it is applied.
   - Without asking, if every pending migration is safe and the database is local (`node .claude/skills/database-migrations/scripts/pending.mjs` says `Database: local`). Safe means it only adds: new tables, new indexes that aren't unique, or new columns that are nullable or have a default. Tell the user what was applied.
   - Also without asking, right after a PR was merged into the default branch: update that branch locally and apply its migrations, if the database is local and no migration can lose data that is there. Step 8 of the `coderabbit-review` skill says how.
   - Ask first in every other case, such as dropping, renaming or changing the type of something, adding a constraint to an existing table, changing existing rows, or a database that isn't local. Say what it changes and that the app can break until then. If you're not sure, ask.
6. Commit the migration together with the code that needs it.

## Knowledge base

The Knowledge base page explains to users what every page is for. Every change that users notice also updates its explanation in `app/lib/help-texts.ts`, in the same PR.

- A new page needs an entry there. The type check fails without one.
- A new feature, button or rule on a page belongs in the tasks or notes of that page, and in `helpFlows` when it changes how pages work together.
- Read the screen while writing: use the names of the buttons and fields as they are shown, and only describe what works now.
- Add `needs` or `pages` to everything that not everyone can do, or that names another page, so people only read what applies to them.

## Pull requests

Assign every PR to its author when opening it: `gh pr create --assignee @me`.
