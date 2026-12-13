# Database design

## Status and principles

The broad product schema below remains a backend-neutral candidate model, not a complete implemented schema. Missions 06–08 add a narrow versioned SQLite schema for local organisation and branch profiles, content/media, staff identities, access controls, and audit events. Local development requires no database server. PostgreSQL and Supabase are deferred, optional future backend decisions. Local records are temporary development data, not production data. No hosted services or production credentials are configured.

## Implemented local management slice

- SQLite is reached through the libSQL client (`@libsql/client`, ADR-020): a local file or `:memory:` by default, or a hosted libSQL (Turso) database for the hosted client demo. All data access is asynchronous. Uploaded files use the `stored_files` table when file storage is `database`.
- Schema migrations live at `src/data/sqlite/migrations/` and are recorded in `schema_migrations`.
- `organizations` contains one provisional local organisation with display name, address, email, phone, and update time.
- `branches` contains four generic development placeholders with independent display name, address, contact fields, administrative status, optional weekly operating hours, and update time.
- `audit_events` stores changed fields' before/after values, a local actor label, target, action, and timestamp. SQLite triggers reject update and delete.

## Internal content and media local slice (migration 002)

- `internal_categories`, `internal_content_records`, `internal_content_tags`, and `internal_content_revisions` store internal drafts and revision snapshots. Organization/branch associations are constrained in schema; draft content has no publication state or customer route.
- `media_assets` stores metadata, safe generated storage key, verified MIME/dimensions/byte size, provenance, rights/source notes, internal review state, optional original-source relationship, and archive restoration state. `media_revisions` is append-only. Audit events are written in the same SQLite transactions as successful metadata/content mutations.
- Image bytes are written under ignored `.local/media/` using UUID filenames, a temporary write plus atomic rename, and restrictive local file mode. A failed database insert removes the newly written image. Images are JPEG, PNG or WebP, max 10 MiB, 12,000 px per edge, 40 MP total; filename/extension are not trusted as a signature. There are no user-controlled file paths and no public storage URL.
- Internal review labels distinguish original photos, edited photos, AI-generated illustrations, client-supplied concepts and unknown source. The app does not generate images. The source file is preserved; edits are separate records referencing the original. An internal approval is not publication/commercial permission.
- API and image-file routes exist only when `NODE_ENV=development`; Mission 08 additionally requires local identity and media-read permission for protected records and file retrieval. This local boundary is not a production authorization model, and the local database must not contain real personal, client-confidential, regulated, or production media.
- Schema migration 002 is forward-only. Existing local records are preserved; uploaded media survives app restarts because only database metadata is reseeded (no media seed files are fabricated).
- `.local/nguni-kush-development.sqlite` is the default ignored file. `npm run db:seed` is repeatable and insert-only, preserving edits across restarts and reseeding. `NGUNI_KUSH_DB_PATH` selects another local path.
- Only active branch display names and IDs feed the customer branch selector. Address, contacts, hours, and audit data remain management-only.
- `/api/dev/management/**` mutation routes reject non-development runtimes, validate values server-side, and now require local identity, permission, and branch-scope checks. The development adapter does not supply production identity or authorization.

## Local management intelligence (migration 006)

Reporting reads current operational records through a reporting data-source contract; dashboard totals are not separately stored. Migration 006 adds indexes for active staff and membership lookups, identity status, compliance review/expiry dates, and content/media update dates. It is forward-only and does not modify prior migration files.

The SQLite reporting adapter derives dashboards, comparison series, attention records, and report rows from organization, branches, staff/identity/membership, content/media, compliance, notification, and audit tables. It does not read or invent catalogue sales, customer, inventory, payment, or financial records. Date filters use ISO calendar dates; timestamps are UTC instants. Exports create access-audit records. Report filters are validated at the API boundary and exports are capped at 10,000 rows.

## Internal product information (migration 007)

Migration 007 is forward-only and adds the `product-information.read`, `.manage`, and `.review` permissions with grants to the existing development roles. It creates configurable product information categories and typed attribute definitions; internal product information records and per-record attribute values; associations to existing organisation media; administrative branch-reference associations; and append-only product revision and information-review event tables. Required foreign keys and uniqueness constraints prevent dangling references, duplicate identities, duplicate category/attribute names, or multiple primary images for one record. Archive state is represented without deleting historical records.

The record stores internal identifier/reference, display name, draft description, configurable category and attribute values, tags, internal notes, internal workflow status, assignment and timestamps. It deliberately has no price, sale availability, quantity, public visibility, product listing, or commercial publication fields. Branch associations mean internal reference only. Media associations reference the existing protected media metadata and files; they do not copy or own file bytes. Only media already accepted for internal use can be associated, and this does not grant public-use rights.

Mutations validate complete request shapes and typed attribute values before writes, use expected versions for record changes, and transact record/value/revision/audit updates. Review actions append immutable decision history and enforce assignment, state transitions, and separation of duties. The development API performs server-side permission and scope checks; SQLite remains private to server code. These application checks are local development controls, not a production authorization policy or database RLS implementation.

This reporting schema use is local-only and relies on application authorization checks. It does not define PostgreSQL grants or RLS; any future database adapter must reproduce the branch and head-office scopes and validate report views/exports against deny cases.
- Adapter tests use temporary SQLite files and in-memory databases. This local slice does not establish the future canonical PostgreSQL/Supabase schema or production retention policy.

## Local identity and access slice (migration 003)

- Migration `003_local_identity_and_access.sql` additively creates staff records, local identities, configurable role and permission definitions, role grants, branch memberships, hashed local sessions, and access audit events. It preserves organization, branch, content, media, and audit data from earlier migrations.
- Initial records in the role/permission tables are provisional local development configuration: system administrator, head-office administrator, head-office reviewer, branch manager, branch operator, and read-only auditor. They are not approved employment policies.
- Staff records hold only development-entered display name, internal identifier, optional contact details/job title, administrative status, account status, branch assignments, and role assignments. Never enter real employee data in this local slice.
- Passwords are protected with per-account salts and Node's built-in scrypt implementation. Sessions store only a digest of the random bearer token and CSRF secret; raw values are sent only in cookies/headers. Local session expiration, sign-out, account disable, and archive revoke access as implemented. Credentials and tokens are excluded from access audit details.
- Access audit events record staff/account/role/membership changes and relevant authentication outcomes. SQLite triggers prevent ordinary update/delete of access audit rows. Retention and privileged access remain undecided for production.
- Server-side guards require identity, permission and branch scope for protected management routes and media bytes. Head-office access requires a role that confers explicit cross-branch scope. These checks are application-level local controls; no production identity provider, PostgreSQL grants, or RLS policies exist.
- Bootstrap is one-time per local database, only in development mode, and requires a developer-supplied username, display name, and strong initial password; there are no seeded credentials. E2E uses generated ephemeral credentials and an ignored local browser state file.
- Local authentication is a replaceable development adapter, not production-ready security. Provider choice, MFA, recovery, shared environment/bootstrap governance, privacy, approved employee fields, role policy, retention and operational controls remain open.
- Forward migration 004 adds the local identity display-name field without rewriting migration 003. The one-time bootstrap display name is retained for the head-office administrator; staff identities fall back to their associated staff display name. Earlier local identity rows retain an empty value and safely use that fallback.

- Treat the organisation and its four branches as the initial domain scope, subject to client confirmation of legal/accounting structure.
- Store branch scope explicitly on branch-owned domain records and validate it through server-side application logic.
- Keep identifiers opaque at application boundaries; do not use an identifier as proof of authorization.
- Enforce relationships, uniqueness, allowed states, and valid ranges in domain/application rules now; add persistence constraints if a database is selected.
- If a future PostgreSQL backend is selected, enable RLS on exposed tables and define least-privilege grants and policies in the same migration.
- Use UTC instants for event timestamps and retain relevant business timezone as configured data after the client supplies it.
- Never seed real customer data or invented production activity. Local fixtures must be clearly identified as synthetic placeholders.

## Candidate entities

Names and fields are illustrative proposals and require review before migration.

| Area | Candidate records | Scope and notes |
|---|---|---|
| Organisation | `organizations` | Organisation/account boundary; legal structure is unconfirmed |
| Branches | `branches` | Four records under the organisation; names and locations remain open |
| Identity | Implemented local staff, development identities, roles, permissions, memberships, sessions, and access history (migrations 003–004); future provider remains open | Local identities and provisional role policy are not production identity or authorization decisions |
| Catalogue | `products`, `branch_listings`, `product_assets` | No products, prices, or listing rules may be invented; commercial visibility is gated |
| Inventory | `inventory_balances` (optional cache), `stock_movements`, `stock_reservations` (if approved) | Movement history is authoritative; branch scoped; reservation semantics open |
| Orders | `orders`, `order_lines`, `order_events`, `fulfilment_records` | Branch scoped; status lifecycle and customer data requirements open; gates disabled |
| Payments | `payment_attempts`, `payment_events`, `reconciliation_entries` | Store provider references and status, never card secrets; provider and finance rules open |
| Promotions | `promotion_definitions`, `promotion_redemptions` | Any commercial/regulated promotion remains disabled pending review |
| Audit | `audit_events` | Append-only to ordinary application users, attributable and access controlled |
| Compliance | `compliance_evidence`, `feature_gate_reviews` (or equivalent controlled records) | Evidence ownership, access, retention, and client approval process must be agreed |

These are not a final schema; avoid prematurely generating migrations from them.

## Implemented local governance development schema (Migration 005)

Mission 09 introduced a local SQLite schema for internal governance only. `compliance_categories` contains configurable names (no categories or client records are seeded). `compliance_records` has an explicit organisation/branch scope, nullable branch foreign key consistent with that scope, optional staff/category references, date fields, draft/review state, optimistic `version`, and actor/timestamp references. `compliance_record_revisions`, `compliance_review_events`, `compliance_evidence_events`, and `compliance_audit_events` are append-only histories. `compliance_evidence` keeps immutable-by-application file-version metadata and a generated private storage key; a replacement links to its superseded version. `compliance_notifications` is unique per recipient and deduplication key.

This schema is a technical local development model, not a client-approved legal record definition. Evidence files remain outside public assets in ignored `.local/compliance-evidence/`; bytes are retrieved through a development-only authenticated endpoint. The 15 MiB cap and date-notice horizon (30 days) are provisional development defaults. Real evidence classifications, validation, retention, access, and notifications must be specified before production. No record state or evidence field certifies legal authorization.

The local adapter performs record writes, revision snapshots, audit events, state transitions, and notification creation inside SQLite transactions where they must agree. Updates and transitions require an expected record version; file replacement uses a per-record unique version. Access is verified server-side against current local identity, active permission grants, and the record's stored branch scope. Branch identity from the interface alone grants no access. Future PostgreSQL/Supabase work remains a separate optional adapter and must reproduce these contracts and deny cases, with row policies/grants tested before exposure.

For the more detailed, explicitly unapproved shared-product/branch-listing proposal and its candidate contracts, see [Catalogue architecture and UX proposal](CATALOGUE_ARCHITECTURE_PROPOSAL.md). Do not infer columns or generate migrations from that proposal until client decisions are recorded.

## Tenancy, membership, and future row policies

Proposed membership relationship: a user may be explicitly assigned to one or more branches within an organisation. Head-office access is a separately represented role/grant with an explicit cross-branch scope. Whether a person may be both branch staff and head-office staff is not decided.

The current local adapter must validate requested scope in application code and must not treat a selected demo branch as a user permission. If a database backend is introduced, document for every exposed table:

1. Which roles have SQL grants for each operation.
2. Which rows each role may read.
3. Which branch and organization scope applies to insert, update, and delete.
4. How head-office access is granted, revoked, and audited.
5. Whether service jobs or reporting views can bypass RLS, and how they are controlled.

Database policies need deny-case tests for every operation. Updates must check both the existing row and the proposed new branch scope. A trusted membership lookup must not itself create a recursive policy or an unreviewed privilege bypass. Local adapter tests should cover the same branch-scope contract when those operations are implemented.

## Inventory integrity

Record a movement for every approved quantity change: source, destination (when relevant), quantity delta, actor/system, timestamp, reason/reference, and idempotency key where requests can be retried. Exact units, lot/batch/expiry requirements, corrections, transfers, waste, reservations, and negative-stock policy are open client decisions.

Apply movement and balance changes atomically using a concurrency-safe strategy in whatever persistence adapter is later selected. Prevent duplicate processing with an idempotency constraint where appropriate. A balance cache, if used, must be rebuildable from movements and tested for consistency.

## Orders and financial records

Use explicit lifecycle events and transactional state changes. Capture an immutable reference/snapshot of approved line pricing and item descriptions once the client defines the product/pricing rules. Never recompute historic records from mutable current catalogue values.

Currency, precision, rounding, taxes, discounts, deposits, refunds, settlement matching, accounting periods, and financial report definitions are unresolved. Do not introduce a default currency or tax policy. Once currency is known, choose and document a representation and constraints appropriate to its minor-unit rules; never use floating-point binary arithmetic for money.

Payment records should contain provider IDs, amount/currency references, state, and reconciliation metadata as needed, but no full card data or provider secret. Provider webhooks must be authenticated, idempotent, and auditable.

## Audit and retention

Audit records should include event identifier, actor identity or system principal, timestamp, action, target, branch/organization scope where relevant, and a safe reason/reference. Decide whether before/after snapshots are permitted and how sensitive fields are redacted. Retention, export, legal holds, deletion, and privileged access are open client/legal questions.

## Future database migration lifecycle

- If a database backend is chosen, add an ordered migration for each schema, policy, grant, trigger, or index change.
- Do not edit a migration that has been applied in any shared environment; add a forward migration.
- Review lock duration, data backfills, constraints, and rollback/recovery plan for nontrivial changes.
- Keep local seed data deterministic, clearly synthetic, and limited to what tests need.
- Run migration checks and backend-specific access-policy tests in that backend's development environment before integrating an exposed-data change. Supabase is optional and is not required for current local work.

## Visual Studio assets (Mission 12 local migration 008)

The existing `media_assets`, `media_asset_revisions`, and shared media-file adapter remain the single asset store. Migration 008 adds nullable SHA-256, transparency hint, transformation JSON, assigned-reviewer and submitter identity metadata to media assets; an index supports exact-hash duplicate lookup. It adds `media_collections`, collection membership rows, configurable technical `media_quality_settings`, and append-only `media_review_events`. The seed collection “Corporate brand materials” is an explicitly provisional empty development collection, not a statement of client brand standards. Technical defaults are bounded development constraints, not approved brand, accessibility, legal, or commercial policy.

Creating a derivative persists its media metadata, source relationship, original file, and creation audit event through the existing media upload transaction boundary. Review assignment/submission/decision changes use SQLite transactions and append review and audit events. Review history cannot be updated or deleted by ordinary application operations. Collection membership, technical requirements, and asset metadata mutations are individually audited. Originals must not be replaced or deleted when a derivative is created, archived, or restored. Hash equality indicates identical bytes only; it does not establish that an asset is approved or usable.

The browser editor currently rasterizes supported local image input through Canvas and exports a PNG. Transformation metadata is validated at the request boundary and output limits are checked again before persistence. Signature/dimension parsing and reported transparency are limited metadata checks; they do not prove full file integrity or pixel-level image quality. No external image processor or hosted storage is used. See migration `src/data/sqlite/migrations/008_visual_studio_asset_management.sql` and the local media directory/database exclusions in `.gitignore`.
# Mission 13B additive local schema

Migration `009_local_inventory_and_preview_roles.sql` adds the no-permission `customer-preview` development role, `inventory.read`/`inventory.manage` grants, `local_inventory_items`, `local_branch_inventory`, and append-only `local_inventory_movements`. Item and branch ownership are explicit and quantity/threshold checks are database constraints. A movement is committed with the cached on-hand update and access-audit event in one immediate transaction.

Migration `010_inventory_count_events.sql` adds immutable `local_inventory_count_events` so an exact count is retained even when discrepancy is zero. Reconciliation updates on-hand to the submitted counted quantity only after reading current state in the same transaction; non-zero discrepancy additionally produces a stock movement. Server APIs validate all body fields and branch membership. These local screens and records concern neutral merchandise fixtures only, begin with zero quantities, and are not linked to regulated PIM, commercial listings, orders or fulfilment.

The five item definitions are inserted by migration 009. Twenty per-branch fixture balances are inserted by `seedDevelopmentDatabase()` after branch placeholders exist. The `ON CONFLICT DO NOTHING` seed path never resets locally adjusted balances or thresholds. Local databases remain ignored, private development state.

## Hero carousel (local development, migration 012)

Migration `012_hero_carousel.sql` adds four explicitly scoped permissions and the `hero_carousel_slides`, `hero_carousel_revisions`, and `hero_carousel_review_events` tables. A slide references one organization-scoped `media_assets` row; its title, description, informational destination, order, local enabled state, fixture marker, review status, assignment, review decision, publication actor/time, and archive state are persisted separately from media provenance and media approval. Database checks prevent enabled drafts and archived slides that remain published. Revision and review-event rows are append-only.

The local bootstrap inserts four neutral, disabled, unpublished fixture slides and corresponding local protected media copies only when the fixture ids/files are absent. Seed conflicts never overwrite existing local work. Storefront rendering uses the explicitly named static neutral fixture illustrations only for the local preview path. Uploaded or library-selected media uses the protected media byte route and is never publicly exposed by the management route. The public API filters at query time for organization media that is approved internally, an internally approved slide, explicit publication, enabled state and non-archived status. No fixture represents a product, price, branch listing, legal claim, regulated promotion, or production approved asset.
# Synthetic merchandise schema extension

Forward-only migration `013_synthetic_merchandise_catalogue.sql` adds `local_synthetic_catalogue` (PIM identity, synthetic ZAR cents, neutral inventory item and draft-only review state) and `local_synthetic_catalogue_listings` (branch-scoped demo visibility). It references, rather than duplicates, internal PIM records and existing local inventory. The repeatable development seed creates 40 neutral records, 80 draft media associations, four branch associations per product and one independent zero-stock row per product/branch. See [the detailed local fixture notes](SYNTHETIC_CATALOGUE_AND_INVENTORY.md).
## Local commerce simulation (migration 014)

Mission 13B.4 uses isolated `local_simulation_*` tables for per-identity/per-branch neutral demo baskets and immutable test order snapshots. These tables are unrelated to any future business order or payment model. Prices are read from `local_synthetic_catalogue` and totals are calculated in the server-side SQLite adapter. Test outcomes are constrained to `succeeded`, `failed`, and `cancelled`; all rows are explicitly fixture-only. See [`LOCAL_COMMERCE_SIMULATION.md`](LOCAL_COMMERCE_SIMULATION.md) for the rule and access boundaries.
