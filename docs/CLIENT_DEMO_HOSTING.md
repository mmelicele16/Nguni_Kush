# Hosted client demo

A way to put the simulated storefront, checkout and delivery tracking online so the client can review it from a link. **It is synthetic only**: no payment processor, courier, address or real customer data is connected, and the regulated commercial gate stays fail-closed.

Do **not** point this at `ngunikush.co.za`. That is the client's existing site; use a separate address such as `demo.ngunikush.co.za`.

There are two supported ways to host it. Both run the same code.

| | Vercel + Turso (recommended) | Container with a disk |
| --- | --- | --- |
| Data | Hosted libSQL database (Turso) | SQLite file on a persistent volume |
| Files (uploads, images) | Rows in the `stored_files` table | Files on the volume |
| Scaling | Serverless, any number of instances | Exactly one instance |
| Set-up | `docs/CLIENT_DEMO_HOSTING.md` § Vercel | `Dockerfile` + volume |

## How it is switched on (fail closed)

`src/server/runtime-mode.ts` is the single check for whether the local sign-in, simulation and management surfaces may run. They run when:

- `NODE_ENV=development` (`next dev`, the normal local mode), or
- the process is a production build **and** `NGUNI_KUSH_CLIENT_DEMO` is exactly `enabled` **and** a persistent database is named: either a hosted one (`NGUNI_KUSH_DB_URL` with a `libsql://`, `https://` or `wss://` scheme **plus** `NGUNI_KUSH_DB_AUTH_TOKEN`), or `NGUNI_KUSH_DB_PATH` naming a real file (not `:memory:`). A configured URL always wins over a path, and an incomplete URL does not fall back to the path.

Anything else (unset, `true`, `1`, `ENABLED`) leaves every one of those routes returning 404, as before. First-run administrator bootstrap (`/api/dev/auth/bootstrap`) stays development-only: a public demo can never be claimed by the first visitor.

The same-origin and `Secure` cookie checks read `X-Forwarded-Proto` / `X-Forwarded-Host` **only** in this demo mode, because the host's proxy terminates HTTPS. Local development ignores those headers.

## Data layer

Local development and the hosted demo use the same code through `@libsql/client` (see the decision record in `docs/ENGINEERING_DECISIONS.md`):

- `src/data/sqlite/database.mjs` is a small async wrapper (`prepare().get/all/run`, `exec`, `batch`, `transaction`). Inside `db.transaction(...)` every statement issued through the same database object, including from helper methods that never received the transaction, runs inside that transaction.
- The database target comes from the environment: `NGUNI_KUSH_DB_URL` (+ `NGUNI_KUSH_DB_AUTH_TOKEN`) for a hosted database, otherwise `NGUNI_KUSH_DB_PATH` (a file or `:memory:`; default `.local/nguni-kush-development.sqlite`).
- Migrations are forward-only SQL files in `src/data/sqlite/migrations`. Migration 018 adds `stored_files`.
- File bytes go through `src/data/sqlite/file-store.mjs`. The filesystem backend is used locally (`NGUNI_KUSH_MEDIA_PATH`, `.local/...`); the database backend is used when a hosted database is configured, or when `NGUNI_KUSH_FILE_STORAGE=database`. Files are never served statically; they are returned only by the authorised APIs.
- A hosted database is **not** migrated or seeded when a serverless instance starts. Run `npm run db:provision-demo` (below) after any deploy that adds a migration. Set `NGUNI_KUSH_DB_SETUP=runtime` to make a long-lived server apply migrations itself.

## Vercel + Turso

Steps that need the project owner are marked **(you)**: they involve accounts and secrets.

1. **(you)** Create a Turso database in a region near the Vercel function region (`vercel.json` selects `dub1`, Dublin, so choose AWS Ireland / `eu-west-1`). Create a database token for it. Keep the URL and token private.
2. From your computer, set up the database once. This applies the migrations, the labelled synthetic seed (catalogue, branch placeholders, images) and the two demo accounts. Re-running is safe; existing accounts are not changed.

   ```powershell
   $env:NGUNI_KUSH_DB_URL = "libsql://<your-database>.turso.io"
   $env:NGUNI_KUSH_DB_AUTH_TOKEN = "<token>"
   $env:DEMO_CUSTOMER_PASSWORD = "<14+ characters>"
   $env:DEMO_REVIEWER_PASSWORD = "<14+ characters>"
   npm run db:provision-demo
   ```

3. **(you)** Create a Vercel project from the `Nguni_Kush` GitHub repository (branch `feature/vercel-libsql` until it is merged) and add these environment variables for Production:

   | Variable | Value |
   | --- | --- |
   | `NGUNI_KUSH_CLIENT_DEMO` | `enabled` (must also be present at build time; it adds the `noindex` header) |
   | `NGUNI_KUSH_DB_URL` | the `libsql://` URL |
   | `NGUNI_KUSH_DB_AUTH_TOKEN` | the database token (mark as sensitive) |

   The demo passwords are only needed by step 2; Vercel does not need them.
4. **(you)** Add the domain `demo.ngunikush.co.za` to the Vercel project and create the DNS record Vercel shows (a `CNAME` for `demo`) at the registrar that hosts the DNS for `ngunikush.co.za`. Do not change the apex record.

## Container with a disk

The `Dockerfile` builds the app and runs `scripts/demo-start.mjs`, which:

1. refuses to start unless the opt-in, a database (hosted or a persistent `NGUNI_KUSH_DB_PATH` with `NGUNI_KUSH_MEDIA_PATH`) and both demo passwords are present;
2. applies the forward-only migrations and the labelled synthetic seed;
3. creates the two demo accounts if they do not exist (it never overwrites an existing password);
4. starts `next start` on `$PORT` (default 3000) with `X-Robots-Tag: noindex, nofollow`.

A GitHub Action (`.github/workflows/demo-image.yml`) builds the image on pushes to `feature/client-demo-hosting` and publishes `ghcr.io/<owner>/nguni-kush-demo:latest`. The image contains code only.

| Setting | Value |
| --- | --- |
| Persistent volume | mounted at `/data` (SQLite file and uploaded synthetic media) |
| `DEMO_CUSTOMER_PASSWORD`, `DEMO_REVIEWER_PASSWORD` | 14+ characters, chosen by the project owner |
| `NGUNI_KUSH_CLIENT_DEMO`, `NGUNI_KUSH_DB_PATH`, `NGUNI_KUSH_MEDIA_PATH` | set in the `Dockerfile`; change only if the volume path differs |

SQLite lives on one disk, so run **exactly one instance** with the volume attached. Back up `/data` before a client session if the data matters.

## The two demo accounts

- `demo-customer` (role `customer-preview`): browse, basket, simulated checkout, own orders;
- `demo-reviewer` (role `head-office-reviewer`): review simulated payments and advance simulated deliveries.

Usernames can be changed with `DEMO_CUSTOMER_USERNAME` / `DEMO_REVIEWER_USERNAME`. Keep the passwords in a password manager or the host's secret store. They are not in the repository or an image.

## Limits (be upfront with the client)

- It is a demonstration: prices are coins, stock and branches are placeholders, and everything is labelled as such in the UI.
- Anyone who has the link can see the storefront; only the two accounts can check out or review. Share the passwords only with the intended reviewers.
- Login throttling is the local per-username limiter (8 failures locks that username for 15 minutes; migration 019 keeps the counter in the database so it holds across serverless instances), not a production control. Do not reuse these passwords anywhere else.
- Uploaded files live in the database. Each file is held in memory while it is read or written, so this is sized for demonstration images and small proof files, not a media library.
- This is not production identity, and nothing here approves enabling cannabis-related commerce. That remains behind the documented regulated gate.

## Checks that were run

Container mode: production build with the flag, served locally behind simulated HTTPS-proxy headers: sign-in succeeds with `Secure` cookies; a customer completed a simulated checkout; the reviewer advanced the delivery; bootstrap returned 404; GET API routes are not frozen at build time.

libSQL conversion: type-check, lint and the unit suite (including the wrapper's transaction routing and rollback, both file-store backends, and the hosted-database gate); a clean `npm ci` and production build in a fresh checkout with an unreachable hosted database URL (the build never opens the database); the full Playwright suite against a local SQLite file (one stale upstream assertion, the expected merchandise count, was corrected); and the file-heavy Playwright specs (media, compliance evidence, payment proofs, carousel, catalogue) again with `NGUNI_KUSH_FILE_STORAGE=database`, which all passed.

**Not yet verified:** behaviour against a real Turso database (network transactions, latency, the first Vercel deploy). That needs the database and Vercel project from steps 1 and 3.
