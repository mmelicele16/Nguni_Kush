# Engineering decisions

This log captures approved foundations and recommendations separately from unresolved choices. Add dated entries for future decisions; do not silently convert an assumption into a requirement.

## Accepted for the foundation

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-001 | Build a modular monolith for the initial product | Supports shared branch and head-office workflows without early distributed-system overhead. |
| ADR-002 | Use Next.js App Router, React, and TypeScript | Approved frontend and application foundation. |
| ADR-003 | Superseded by ADR-009 for active local development | The original decision preferred PostgreSQL/Supabase. The client later clarified that both are deferred optional backend choices, not local setup requirements. |
| ADR-004 | Use Vitest for unit/component tests and Playwright for end-to-end tests | Approved testing stack. |
| ADR-005 | Model four branches under one organization with explicit head-office cross-branch permissions | Meets the approved high-level operating model; legal/accounting entity structure remains unconfirmed. |
| ADR-006 | Enforce authorization in server code and the data-access boundary; mirror it in database policies if a database is selected | Defense in depth; UI-only access control is insufficient. |
| ADR-007 | Keep cannabis-related commercial workflows disabled until permissions/legal requirements are verified | Prevents the application from implying or enabling unverified commercial activity. |
| ADR-008 | Use a provisional design token system without inventing a logo or final identity | Establishes reusable visual foundations while leaving brand decisions to the client. |

## Recommendations recorded, not yet client decisions

- Keep domain and application contracts independent of persistence; choose a database only when an approved requirement calls for one.
- Use explicit user-to-branch membership and separately granted head-office scope.
- Treat “Visual Studio” as a proposed internal product-image workspace name only.
- Prefer append-only inventory movement and audit histories, transactional financial writes, and idempotent external requests.
- Select hosting, payment/delivery providers, currency, and legal controls only after requirements are supplied.

## Deferred decisions

- Exact role catalog and permission matrix.
- Branch identities, locations, legal entities, currencies, time zones, and operating policies.
- Offline capability and conflict resolution.
- Customer identity and eligibility checks.
- Inventory lot, expiry, transfer, and correction model.
- Order, cancellation, refund, fulfilment, and payment lifecycles.
- Applicable legal permissions, public content, age/eligibility controls, retention, and advertising restrictions.
- Image rights, moderation, and approval process; whether “Visual Studio” is retained.
- Hosting provider, GitHub organization/repository, CI/CD, monitoring, and release controls.

No hosted service decision or production deployment has been made.

## Catalogue architecture proposal — pending product approval

The current proposal recommends separate shared product-master and branch-listing aggregates plus immutable media provenance. This is not an accepted architecture decision (ADR), approved schema, or permission to implement management/publishing flows. Do not treat its candidate statuses/contracts as confirmed policy. Record client decisions before implementation.

## Later direction change

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-009 | Local-first application development uses replaceable data-access interfaces and clearly identified development fixtures. PostgreSQL/Supabase are deferred optional backends. | Keeps local development and tests independent of Docker, hosted databases, and external services while retaining a path to add a backend adapter later. |

| ADR-013 | Internal content and media are stored locally through the existing SQLite adapter plus a private filesystem adapter. Original image bytes are immutable; edits/illustrations are separate records linked to a source. Internal review cannot publish content. | Preserves local-first development and source provenance without a new dependency or external storage provider. Migration 002 is additive. This introduces no production storage or authorization claim. |

## Client visual reference decision — 24 November 2026

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-010 | Use the client-supplied Nguni_Kush logo image provisionally in the local storefront. Include requested product/packaging photos only as visibly disclosed local development concept fixtures, never as verified listings. | Aligns the interface with the supplied olive, charcoal, ivory, and muted brass direction. Product identity, embedded claims, rights, availability, and publication approval remain unverified. The logo is replaceable and is not declared final brand approval. |
| ADR-011 | Use the native HTML dialog for the read-only product experience card. | Gives mobile a full-screen sheet and desktop a centered detail panel, while preserving the originating storefront state and relying on native focus, Escape, and modal behavior. No commercial controls are included. |
| ADR-012 | (Superseded for the driver by ADR-020.) Use Node.js built-in SQLite for local-only organisation and branch profile persistence. | Node 24.20 provides `node:sqlite`, avoiding another dependency or service. SQL remains isolated under `src/data/sqlite/`; migrations and idempotent seed records preserve local edits. This is not a production database selection. Local identity is separately covered by ADR-014. |

## Mission 08 local identity decision

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-014 | Use a replaceable development-only local identity adapter, SQLite migrations 003–004, centralized permissions and server-side branch-scope guards for staff management and protected management routes. | Makes local staff/access workflows testable without an external identity service. Password verifiers use salted scrypt; sessions store token/CSRF digests and expire; sensitive actions are audited. Initial roles are provisional. This adapter is not production-ready and creates no production authentication or policy decision. |

Migration 003 is forward-only and adds staff, local identities, role/permission definitions, role assignments, branch memberships, revocable sessions, and append-only access audit events. Migration 004 adds the bootstrap identity display name without rewriting earlier local databases. A first user is created by a one-time local bootstrap that requires developer-supplied credentials; no default username/password is present. Authenticated routes use server-side identity, centralized permission checks, explicit branch membership or head-office scope, origin/CSRF validation on mutations, and development-only route availability. Local sessions use `HttpOnly`/`SameSite=Strict` cookies and are invalidated on sign-out, account disable, or staff archive. The local rate limiter is process-memory based and is not suitable for multi-process production. All role labels and grants remain provisional until the client defines production governance.

## Mission 09 local governance decision

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-015 | Implement internal governance through domain-owned compliance contracts, SQLite migration 005, private generated-key evidence storage, server-enforced current permissions/branch scope, optimistic record versions, append-only decision/audit history, and deduplicated local notifications. Keep evidence and decisions separate from the regulated feature-gate registry. | Enables local workflow development and security testing without hosted infrastructure. The 15 MiB evidence cap and 30-day notification horizon are provisional technical defaults. Categories remain empty until client-configured. This is not a legal record schema, production identity decision, evidence verification, or permission to operate commercial workflows. |

The review workflow rejects self-approval and requires the assigned reviewer to progress or decide a submitted record. Internal acceptance is a local review outcome only. Evidence file references are generated and private; file access is authenticated and never exposed through public URLs. Due-date notices are generated on local notification reads, use a recipient+record+date deduplication key, and need no scheduler or external messaging provider. Client/legal decisions remain open for evidence requirements, reviewer authority, notifications, retention, and privacy.

## Mission 10 local reporting decision

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-016 | Add a domain-owned reporting contract and permission-aware server service backed by current local SQLite records; keep visualizations dependency-free and CSV export authorized, bounded, formula-safe, and audited. | Provides actionable local management intelligence without duplicated dashboard totals or external services. Migration 006 adds indexes based on reporting query patterns. Current definitions cover only administration and internal governance; no sales, customer, inventory, payment, or financial reporting is implied. This does not constitute production authorization or a compliance determination. |

Report date ranges use UTC calendar dates and generation timestamps are UTC instants. Head-office reporting requires both the reporting permission and explicit head-office scope. Branch dashboards require branch membership or the same explicit head-office scope and filter each metric group by module permission. CSV records exports in the local access audit. These behaviors are local development controls and must be revalidated in any future persistence/identity adapter.

## Mission 11 internal product information decision

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-017 | Implement an internal-only, unpublished product information module using SQLite migration 007, domain-owned typed contracts, configurable categories/attributes, protected references to existing media, explicit branch associations, optimistic record versions, append-only revisions and reviewer decisions, and dedicated product-information permissions. | Enables local information organization and review without approving a public catalogue or commercial behavior. Internal acceptance is an information-quality result only. No price, availability, stock, customer visibility, or publication field exists. Client categories/products/claims are not seeded. This is not a production schema or legal approval. |

Product-information metrics are derived from persisted internal records, with report rows scoped by explicit branch associations and report visibility requiring the module permission. The current internal review workflow requires assigned reviewers and separation from the submitting author. Head office manages content; authorized branch users receive read-only associated references. Public shared-master/branch-listing behavior remains a separate pending product decision.

## Mission 12 local digital asset management decision

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-018 | Extend the existing protected media module and SQLite store with migration 008 for collections, SHA-256 duplicate metadata, transformation metadata, configurable technical constraints, and append-only internal review events. Implement image adjustments with browser-native Canvas, persisting each result as a new PNG derivative that references its source. | Avoids duplicate asset storage, new dependencies, and external processing while preserving source files and provenance. Collection and quality configuration are explicit head-office operations; media reads/uploads continue through current identity, permission, and branch-scope guards. Technical limits and the seeded empty corporate collection are local development defaults. No internal status grants publication, image rights, or regulated commercial approval. |

Supported uploads are parsed for selected file signatures, dimensions and limits; generated derivatives are revalidated before storage. Transparency is recorded as a format-metadata hint and exact duplicates are detected by content hash. These checks do not decode every pixel, scan for malware, guarantee image quality, or assess copyright. Product-information media links continue to reference the existing assets. Local media bytes and database files remain excluded from Git. No AI image generation or external service is used.

## Mission 13B.2 customer application and informational carousel

| ID | Decision | Rationale / consequence |
|---|---|---|
| ADR-019 | Reframe customer pages as a compact responsive application with shared Home/Explore/Branches/Account navigation; make branch selection open a safe public placeholder information page. Add a SQLite-backed informational carousel through migration 012 using existing protected media, assigned internal review, and separate explicit publish authorization. Seed neutral local illustrations as disabled, unpublished development fixtures. | Keeps customer navigation coherent on phones and desktop, makes branch context useful without exposing internal branch records, and makes carousel changes persistent without treating a local fixture as public content. Public display requires image review, slide review and a separate publisher action. The local-only carousel fallback is clearly watermarked. No external service or dependency was introduced, and regulated commerce remains disabled. |

Carousel edit, review, and publication are separate states. Internal drafts are available only to specifically authorized management APIs; anonymous customer routes receive only the public projection, except for the four local, neutral, watermarked fixtures used when no authorized public slide exists in development. The media library remains the only image-byte store. Any use of customer-supplied images remains subject to the existing provenance and rights review requirements; local internal approval is not a legal or commercial use determination.
# Decision: isolate neutral synthetic catalogue pricing and listings

Mission 13B.3 introduces a development-only neutral merchandise collection. A separate `local_synthetic_catalogue` table stores clearly labeled synthetic ZAR amounts and demo listing state while sharing the existing PIM product identity and protected media references. This keeps fixture values from being interpreted as approved client prices or actual catalogue publication. The rows remain drafts; no commerce or regulated-product capability gate is enabled. This decision does not resolve production price, tax, availability, inventory or publication policy.

# Decision: simulated manual EFT and proof-of-payment review (Step 5)

Step 5 extends the local neutral merchandise simulation with a manual-EFT path instead of building a real payment flow. Migration `015_simulated_eft_payment_review.sql` rebuilds the append-only `local_simulation_orders` table (copying existing rows unchanged and recreating its immutability triggers) so an order snapshot can record `payment_method='simulated_eft'` with status `simulated_eft_pending`. SQLite cannot alter a CHECK constraint in place, and the migration runner keeps foreign keys enforced inside one transaction, so order lines are moved to a temporary table and restored. A dedicated test applies migrations 001–014, inserts a prior order, applies 015 and verifies the rows, foreign keys and triggers survive.

Payment state lives in a separate `local_simulation_eft_payments` row whose only permitted transitions (`awaiting_proof → proof_submitted → verified | rejected`, `rejected → proof_submitted`) and version increments are enforced by a database trigger. Proofs and reviews are append-only tables; a trigger and the application both block a reviewer from deciding their own payment. Proof bytes are stored under the ignored `.local/simulation-payment-proofs/` directory with random names, type-checked from their bytes, capped at 5 MiB, and returned only to identities holding the new `simulation.payments.review` permission with head-office scope. Bank details are explicit placeholders because the client has not supplied banking details. A "verified" decision is a simulation outcome only: it does not capture funds, accept an order, move stock or start fulfilment, and no regulated capability gate is changed. Real EFT reconciliation, refund and banking policy remain open client decisions.

# Decision: replace the synthetic catalogue with the ngunikush.co.za demonstration products behind a regulated gate (Step 6)

**Source and status.** The project owner asked for the products on https://ngunikush.co.za/ to replace the synthetic merchandise in the local build. That site labels itself a demonstration ("Products, prices, stock, dispensaries and distances are made up… Images are concepts… Nothing here is for sale"). Its nine items, names and prices were copied as local development fixtures and are not verified client data. No descriptions, materials, finishes or stock were supplied, so none are invented ("Not supplied").

**Prices are in coins, not rand.** The source prices are in "coins". The persisted columns keep their legacy `*_zar_cents` names (a forward-only migration rename was out of scope), but for these fixtures the stored value is `coins × 100` and the UI renders it through `formatCoins`. No coin-to-rand rate exists, so none is applied or implied; a real rate or currency model is an open client decision.

**Regulated gate (fail closed).** The pre-rolls, the tube set and the edibles are cannabis-related. `AGENTS.md` keeps catalogue purchase and checkout for such goods off until the client documents and approves the gate. Migration `016_ngunikush_demo_catalogue_gate.sql` adds `local_synthetic_catalogue.regulated_gate`; those seven rows are flagged. The simulation data source refuses them on the server unless `isRegulatedFeatureEnabled("cataloguePurchasing")` is true, which it never is, so basket and checkout fail closed and the UI shows a disabled control with an explanation. Only the Cap and T-shirt remain purchasable in the local simulation. The project owner asked for all nine to be buyable; this was deliberately **not** done because enabling needs the documented evidence, entity and locations covered, approver and review date that `AGENTS.md` requires, which has not been supplied. To enable later: record that evidence in `docs/`, add a reviewed, server-side-tested gate change in `src/lib/compliance`, and update the tests that assert refusal.

**Existing databases.** The same migration hides the earlier 40 synthetic items (`visible = 0`) and removes them from open baskets; the product records stay because foreign keys are `RESTRICT` and orders keep immutable snapshots. Fresh databases only ever contain the nine new items.

**Images.** Nine concept images were downloaded from the project owner's site and resized to 440×520 WebP. Their rights and accuracy are unverified and recorded as such in the media provenance fields.

# Decision: simulated delivery for paid test orders (Step 6b)

**Context.** The simulation covered payment (instant outcomes and manual EFT) but ended at the order record. The project owner asked for a demonstration checkout that simulates payment and delivery without linking to any payment platform.

**Decision.** Add a local-only delivery state machine per paid or awaiting-transfer test order, advanced manually by head office. It is separate from the immutable order snapshot (which cannot change) in the same way the EFT payment row is. Transitions, the payment prerequisite and append-only history are enforced in SQLite triggers; the server re-validates every request body and version.

**Boundaries.** No address, fee, courier integration, stock movement or fulfilment record is created, and the regulated fulfilment gate is not consulted because nothing is fulfilled. Regulated products still cannot enter a basket, so they cannot reach delivery.

**Trade-off.** Head office advancing statuses by hand is deliberately manual rather than timer-driven: it is deterministic to test and makes the simulated journey easy to demonstrate. A timer or webhook can replace the button later without changing the model.

# Decision: hosted client demo mode

**Context.** The project owner asked for the simulated storefront to be reviewable online by the client. Every local identity, simulation and mutation route was gated on `NODE_ENV === "development"`, which a hosted production build cannot satisfy, and `AGENTS.md` requires those routes to stay unavailable outside development.

**Decision.** Replace the scattered checks with one fail-closed function, `isLocalRuntimeEnabled()` (`src/server/runtime-mode.ts`). A production build qualifies only when `NGUNI_KUSH_CLIENT_DEMO` is exactly `enabled` and `NGUNI_KUSH_DB_PATH` names a persistent file. First-run bootstrap stays development-only. Forwarded proxy headers are trusted for the same-origin and `Secure` cookie checks only in this mode. A `Dockerfile` and `scripts/demo-start.mjs` provision two named demo accounts from host-supplied passwords. See `docs/CLIENT_DEMO_HOSTING.md`.

**Also fixed.** Twelve GET route handlers were being prerendered at build time under cache components, so a production build served frozen 404/empty responses; they now call `connection()`. The product-detail client component received its availability from `NODE_ENV` (inlined at build) and now takes it from the server.

**Trade-off.** This deliberately widens where the development-grade identity may run, which `AGENTS.md` treats as a guarded boundary. It is limited to a clearly labelled synthetic demo on an operator-chosen host and is off unless two explicit settings are present. It is not production identity and gives no compliance claim. Hosting that survives restarts needs a persistent disk and a single instance, because the data layer is SQLite.

# Decision: libSQL data layer and hosted demo on Vercel (ADR-020)

**Context.** The hosted client demo needs a public address on `demo.ngunikush.co.za`. The project owner already hosts other sites on Vercel, where there is no persistent local disk, so the built-in synchronous `node:sqlite` file (ADR-012) and the local media directory cannot hold state there. The project owner explicitly authorised moving this application's data to a hosted database and chose Turso (libSQL) over Supabase Postgres. The existing 17 migrations, 50 triggers and SQLite-specific SQL (`INSERT ... ON CONFLICT`, triggers raising `ABORT`) are part of the security design (append-only audit, immutable decisions) and would need rewriting for Postgres.

**Decision.** Use `@libsql/client` as the only database driver. It opens a local SQLite file or `:memory:` exactly as before and, with `NGUNI_KUSH_DB_URL` and `NGUNI_KUSH_DB_AUTH_TOKEN`, a hosted Turso database over the network. The data layer is now asynchronous throughout; `src/data/sqlite/database.mjs` wraps the client and keeps the call shape of the previous code. Transactions use `db.transaction(...)`, which routes every statement issued through the same database object (including from helper methods) through the open transaction. Uploaded and seeded file bytes sit behind a small file-store abstraction (`file-store.mjs`) with a filesystem backend for local use and a `stored_files` table (migration 018) for hosts without a disk. Business modules still depend on domain interfaces, not on the driver.

**Security.** Demo mode still needs `NGUNI_KUSH_CLIENT_DEMO=enabled` in a production build, and now accepts a hosted database only when the URL has a libsql/https/wss scheme and a token is present; an incomplete URL does not fall back to a local path. Bootstrap stays development-only. The auth token is read only on the server and is never logged or committed. Files stay private to the authorised APIs. Hosted databases are migrated and seeded by an explicit operator command, not by public requests.

**Trade-offs.** Every query is now a network round trip on a hosted database, so the Vercel function region should match the Turso region (`dub1` with AWS Ireland). Local file transactions use a separate connection, so a competing writer waits up to 5 seconds before failing. On Windows the native SQLite handle is released only at garbage collection, so tests that delete a database file tolerate EPERM. Files in the database are loaded fully into memory, so this suits the demonstration, not a media library. A new runtime dependency (`@libsql/client`, with its native `libsql` binaries per platform) replaces the zero-dependency built-in SQLite; it is pinned through the lockfile.

**Verification.** On 2026-12-13 a Turso database was provisioned and the first Vercel deployment served the storefront and a customer sign-in. The reviewer flow has not been exercised on the hosted site.
