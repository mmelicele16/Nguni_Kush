# Handover: libSQL data layer and Vercel hosting for the client demo

Branch: `feature/vercel-libsql` (from `feature/client-demo-hosting`). Authorised by the project owner: move this application's data to a hosted database (Turso / libSQL) so the demo can run on Vercel at `demo.ngunikush.co.za`.

## Done

- Whole data layer is asynchronous on `@libsql/client` (`src/data/sqlite/database.mjs`). Same SQL, migrations and triggers; local files and `:memory:` behave as before.
- `db.transaction(...)` replaces manual `BEGIN/COMMIT/ROLLBACK`; helper methods that never receive the transaction still run inside it.
- Files (media, compliance evidence, simulated payment proofs, seeded images) go through `file-store.mjs`: filesystem locally, `stored_files` table (migration 018) when a hosted database is configured or `NGUNI_KUSH_FILE_STORAGE=database`.
- `runtime-mode.ts` accepts a hosted database (libsql/https/wss URL **and** token) as the persistent store for client-demo mode; otherwise unchanged and fail-closed.
- Hosted databases are set up by `npm run db:provision-demo` (migrations, synthetic seed, two demo accounts), not on cold start.
- Docs: `docs/CLIENT_DEMO_HOSTING.md` (Vercel + Turso steps), ADR-020, database design, `vercel.json` (`dub1`).

## Verified

Type-check, lint and the unit suite pass; a clean `npm ci` + production build succeeds with an unreachable hosted database URL (the build never opens the database); full Playwright suite against a local SQLite file, plus the file-heavy specs again with database file storage. Sign-in throttling moved into the database (migration 019).

## Not verified / still to do

- Everything against a **real Turso database** and the **first Vercel deploy**. Needs the project owner: create the Turso database and token, add the Vercel project, environment variables and the `demo` CNAME (steps in `docs/CLIENT_DEMO_HOSTING.md`). Secrets must be entered by the owner, never committed.
- Run `npm run db:provision-demo` after any deploy that adds a migration.
- PR #1 and PR #2 on the fork remain open and unmerged.

## Gotchas

- `:memory:` clients have one connection; use `db.transaction`, never a second concurrent query outside it.
- On Windows the native SQLite handle is freed only at garbage collection, so deleting a just-used database file can fail with EPERM; tests use `removeDirectory`.
- Do not commit `tsconfig.json` changes made by Next, the `.claude/` folder, or the untracked `Incoming/` folder.
