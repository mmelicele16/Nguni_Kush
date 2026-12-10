# Architecture

## Status

Local development is the active environment. The user-provided initial product baseline now informs planned customer, branch, and head-office workflows and the storefront visual direction; it leaves legal entity boundaries, branch identities, permissions, workflows, and provider eligibility unresolved. Missions 03–04 establish a non-commercial storefront slice and replaceable development data adapter. PostgreSQL and Supabase are deferred, optional backend choices; no external service or container runtime is required. Git is initialized locally on `main` with no remote; no production credentials or services are configured.

## System shape

Use a modular monolith: one Next.js application with clearly bounded feature modules. Each business module depends on its domain and application contracts. Composition roots supply replaceable data-access adapters. Storefront concept content remains deterministic in-memory fixtures; organisation and branch profiles use a local SQLite implementation behind the management data-access contract. Choose any hosted backend separately in a future stage.

```text
Customer / Branch staff / Head office
                 |
        Next.js App Router
    UI -> application use cases
                 |
       domain contracts
                 |
      data-access port
                 |
      local SQLite management adapter
```

The browser is an untrusted client. Server-side checks and data adapters enforce application rules even when a UI check is absent or requests are crafted manually. Future adapters may add database constraints and row-level policies as defense in depth.

## Runtime boundaries

- **Presentation:** route layouts, pages, and reusable components; no direct trust in browser-supplied scope.
- **Application/server:** validates input, resolves identity and permissions when authentication is introduced, invokes feature services, and applies compliance gates.
- **Feature modules:** contain domain rules and explicit interfaces for storefront, branch operations, catalogue, inventory, orders, payments, administration, promotions, reporting, accounts, audit, and image management.
- **Data access:** domain-owned interfaces define what a module needs. In-memory storefront fixtures and local SQLite management records implement their respective contracts. SQLite-specific code stays in `src/data/sqlite/`.
- **Optional future persistence:** PostgreSQL/Supabase remains deferred. A later adapter must implement the domain contracts without moving SQL/provider details into business features.
- **External providers:** payment, delivery, messaging, and hosting adapters are not selected or configured.

Suggested structure:

```text
src/
  app/                         Next.js routes and root layout
  components/                  Shared presentation components
  features/
    storefront/                Public discovery and branch context
    branch-operations/         Branch workspace and dashboard
    catalogue/                 Shared products and branch listings
    inventory/                 Stock state and movement rules
    orders/                    Order lifecycle and fulfillment
    payments/                  Payment and reconciliation adapters
    head-office/               Explicit cross-branch administration
    promotions/                Merchandising and gated campaigns
    reporting/                 Branch and consolidated views
    identity/                  Profiles, membership, roles, grants
    audit/                     Sensitive action history
    image-studio/               Proposed product image workflow
  lib/                         Shared validation, feature gates, utilities
  data/
    development/               Temporary fixture adapter and fixtures
  server/                      Composition root and server-only services
  # future database adapters belong under src/data/<provider>/
tests/e2e/                     Playwright user journeys
```

Folders should be added when the first approved module is implemented; empty folders do not imply delivered functionality.

## Four branches and head office

Model the four operating branches as four records scoped to one organization until the client confirms a different legal/accounting structure. Branch-owned application data carries a branch identifier. The local development identity slice now stores explicit role/permission assignments and branch memberships. Branch users can access assigned scope only; head-office cross-branch access comes from explicit development role grants. These controls are enforced in local server code, not by UI selection. If a database backend is adopted, equivalent grants and RLS policies must be added and tested. Placeholder branches and preview switching are not real business or inventory scope.

Consolidated reporting should use an authorized server-side query or carefully designed data-access operation with explicit caller permissions. If a database backend is later adopted, review row-level policies for views, functions, exports, scheduled jobs, and storage. Do not grant every user broad data access to make reporting convenient.

Branch isolation is not the same as separate independent databases or offline replicas. Offline behavior is unresolved; if required, it needs a deliberate synchronization/conflict architecture before business data work.

## Internal governance slice (Mission 09)

The local compliance/governance module uses domain-owned contracts in `src/features/compliance/domain/`, a SQLite adapter in `src/data/sqlite/sqlite-compliance-data-source.ts`, a private local evidence-file adapter, and server composition/authorization in `src/server/compliance.ts`. Compliance record handlers live under the development-only `/api/dev/governance/compliance/**` route family. The browser never accesses SQLite or the evidence directory directly.

Migration 005 adds configurable categories, organisation- or branch-scoped records, optimistic versions, append-only revision/review/audit events, evidence metadata and version links, and identity-scoped notifications. Evidence bytes are written under ignored `.local/compliance-evidence/` using generated filenames and served only by an authenticated, no-store route. PNG/JPEG/WebP use the existing signature/dimension validator; PDFs require a PDF header and EOF marker. The default 15 MiB cap is a technical development constraint. This is not a malware scan, legal assessment, or production storage design.

The current development state machine supports draft → submitted → under review → changes requested → resubmitted → under review → internally accepted/rejected, plus withdrawal and archive/restore. Transitions use expected versions, a SQLite transaction, and append-only history. Review decisions require the explicitly assigned active reviewer, a reason for a decision/change request, and separation from the creator/submitter. Reviewers cannot change the commercial capability registry. The due-date notice horizon currently uses a 30-day local default and is evaluated on notification reads without a scheduler or external service.

The local data adapter does not provide production-grade identity or a legal compliance system. Production use remains blocked on client/legal definition of evidence policy, authority, reviewer responsibilities, privacy, retention, audit access, due-date rules, and the applicable legal requirements. No internal status means “licensed,” “compliant,” or “approved.” All regulated capabilities remain fail-closed.

## Security and compliance flow

For each protected request:

1. In local development, verify the replaceable local session; production identity remains unimplemented.
2. Resolve the requested action and current roles/memberships from trusted server-side data.
3. Verify permission and branch scope or an explicit head-office grant on the server, including existing and proposed scope for updates.
4. Check the relevant compliance feature gate; fail closed.
5. Execute through the module's data-access interface. A future database adapter must preserve user scope and may add row-level security.
6. Commit sensitive multi-record changes transactionally and write attributable audit events without passwords or session secrets.

The local identity module is in `src/features/identity/` and uses additive SQLite migrations 003–004. It supports one-time developer-supplied administrator bootstrap, hashed local passwords, expiring/revocable sessions, CSRF checks, login throttling, staff, roles, permissions, and branch membership. Protected management APIs and internal media retrieval use centralized server-side guards. After sign-in, the local adapter routes a head-office-granted identity to the head-office workspace and a branch-only identity to its first explicitly assigned development branch; identities without either scope receive an explicit unassigned-workspace message. A validated `returnTo` path from a protected route takes precedence, while each destination still performs its own server-side authorization. This is a development-only adapter and does not settle production identity, MFA, recovery, authorization policy, or operational controls.

No gate is enabled by environment configuration alone. Approval evidence and review cadence are client/legal decisions. The local preview is not a legal determination or operational storefront.

## Transactions and domain invariants

- Represent stock changes as append-only attributable movements; update any cached balance atomically.
- Order, inventory reservation, payment state, and audit changes must have defined transaction boundaries and idempotency behavior.
- Never accept totals, branch authorization, role grants, or resulting stock balances as authoritative browser values.
- Use persistence constraints for uniqueness, relationships, allowed state transitions, and valid ranges when persistence is introduced. Define cancellation, correction, negative stock, currency, rounding, tax, and refund rules with the client before implementing them.
- Financial oversight reports must define their source data, status filters, currency, time zone, and treatment of reversals before they are considered authoritative.

## Local, hosted, and production environments

### Mission 13B integration additions

- `/account` and `/workspace` use the existing local identity session. The available workspace list is derived from server-side role and branch memberships; customer preview is a non-privileged route. `/admin` is a separate route guarded by the `system-administrator` role and reuses staff/role management without exposing secret values.
- The inventory module is distinct from PIM branch associations. `src/features/inventory/domain/` owns the inventory contracts; the UI calls a development-only route handler; `src/data/sqlite/sqlite-inventory-data-source.ts` is the SQLite adapter selected by `src/server/inventory.ts`.
- Migration 009 adds the neutral fixture ledger and inventory permissions; migration 010 adds immutable stock-count observations. The adapter uses `BEGIN IMMEDIATE`, writes a movement/count and audit event in the same transaction, rejects negative stock and invalid input, and applies branch membership checks before adapter mutation. Head-office access is explicitly role-scoped. Stock starts at zero.
- Forty neutral merchandise records and their branch-specific inventory/listing rows are marked synthetic development fixtures. Shared seeds are conflict-safe and preserve locally edited quantities and thresholds. This is not real inventory, regulated PIM content, a reservation, or fulfilment capability.
- Mission 13B provisions only when explicitly run with `NODE_ENV=development`; accounts already present are skipped. The proposed role map lives in `docs/MISSION_13B_IMPLEMENTATION.md` and remains a local testing assumption. Credentials are never part of HTTP responses or application UI.

The local implementation includes a managed informational hero carousel, a nine-item demonstration PIM dataset copied from the ngunikush.co.za demonstration site (cannabis-related items display-only behind a regulated gate), and a development-only neutral commerce simulation. Carousel management is available at `/head-office/hero-carousel`; catalogue, inventory, basket, checkout, test-order history and authorized management inspection are described in `docs/LOCAL_COMMERCE_SIMULATION.md` and `docs/LOCAL_DEMO_GUIDE.md`. These modules use local SQLite and protected local media, remain separated from regulated commercial data, and are unavailable as operational commerce in production. See `docs/MISSION_13B_IMPLEMENTATION.md` for current verification and `docs/ENGINEERING_BACKLOG.md` for retained browser, performance and accessibility work.

### Local application shell

The App Router exposes `/` for the customer preview, `/branch/**` for branch management, and `/head-office/**` for head office. A shared visual system supplies type, color and interaction foundations; the customer storefront, branch workspace and head-office console use purpose-specific navigation and layouts. The development-only workspace switcher is a local preview convenience, not an authentication or production navigation model. `src/data/sqlite/` stores the local organisation and four branch placeholders. The adapter applies ordered SQL migrations, runs idempotent insert-only seed data, writes profile changes and audit events transactionally, and preserves data across app restarts. The default database is `.local/nguni-kush-development.sqlite`, ignored by Git. `npm run db:seed` adds missing placeholders and never replaces existing rows.

The provisional UI system lives in `src/app/design-system.css` and is imported alongside the base stylesheet. It uses a restrained forest/olive and warm-neutral palette, sans-serif management typography, selective serif customer/brand typography, local concept images and the client-supplied provisional logo. Client concept imagery and generic records remain clearly marked as unverified development material. This design direction is replaceable and is not a final identity or production readiness claim.

Branch selection in the customer preview is display context only. It does not authenticate a user or establish authorization. Organisation and branch profile mutation routes return 404 outside `NODE_ENV=development`; this is a development boundary, not production authentication. Audit events are append-only in the local schema. Staff, approvals, internal governance, and reporting use local development identity and permission services; they are not production identity or legal compliance controls. Regulated capability gates remain fail-closed.

The storefront read port now includes a branch-scoped catalogue snapshot (`branchId` plus listing identities). The local adapter returns an empty snapshot for each known placeholder branch and `null` for unknown IDs. Catalogue entries intentionally have no price or availability fields at this stage. The server page loads snapshots through the composition root and passes them to the interactive client experience; the feature UI does not import the adapter. The separate illustrative image gallery is never used as catalogue data.

Mission 13 customer branch choices use the browser-only `nguni-kush.preview-branch.v1` key, containing only a development placeholder ID. The external-store hook validates each ID against the public fixture list and uses an empty server snapshot, avoiding hydration divergence. This preference is presentation context; it grants no permissions. Public branch routes use only the generic development fixture labels. They do not query management SQLite, because editable internal branch names, addresses, contacts, and hours do not yet have explicit public-display authorization. Public About, Contact, Privacy, Terms, and Accessibility pages remain in an unpublished state until client-approved copy is supplied; the FAQ states only verified preview boundaries.

The public catalogue proposal separates an organisation-level shared product master from independently governed branch listings. Public listings remain under product review: their schema, customer visibility, branch overrides, availability, pricing, and publication rights are not approved. Mission 11 adds an internal-only product information module that does not publish or represent availability. See [catalogue architecture and UX proposal](CATALOGUE_ARCHITECTURE_PROPOSAL.md).

### Internal product information (Mission 11, local development)

`src/features/product-information/` owns neutral internal record, category, typed attribute, review, and media-reference contracts. `src/server/product-information.ts` composes the SQLite adapter in `src/data/sqlite/sqlite-product-information-data-source.ts`; SQLite details do not leak into the UI. Migration 007 adds configurable classification, internal records and values, protected media associations, branch reference associations, append-only revision history, and information-quality review events. Record edits use optimistic versions and transactional saves. Archived records and classifications are restorable; categories cannot form cycles; configured attributes are type-checked and required values are checked before submission.

Head-office routes at `/head-office/products` manage internal records; `/branch/product-information` shows only records associated with the explicitly authorized development branch. The associated branch is an administrative reference only: no pricing, availability, stock, distribution, or sale eligibility is stored or implied. Existing organization media must already be accepted for internal use before association. Media bytes remain in the existing protected library and require product-information plus media permission. Original/derived provenance is retained; no image generation service is connected. Internal reviewer assignment and decisions use explicit permissions and prevent self-approval. Internal acceptance is not publication, legal approval, or permission for public image use.

The development-only `/api/dev/product-information/**` routes enforce identity, CSRF, permissions, branch/head-office scope, strict request schemas, and production-mode unavailability. The storefront does not query these records. Fixtures used in tests are neutral synthetic records, not client products. This is not production identity, database policy, or a legal/compliance determination.

### Internal content and media (local implementation)

Internal content and media use domain contracts in `src/features/content-media/`, a server composition module, and the existing local SQLite database with migration 002. Branch workspace queries are constrained to the selected placeholder branch; head-office screens can filter organization and branch associations. Since Mission 08, read/write operations are also guarded by local identity, permission, and branch scope on the server; these controls remain development-only and are not production authorization. Local image bytes live beneath `.local/media/` (or the private `NGUNI_KUSH_MEDIA_PATH` override); metadata, provenance, review state, source/derivative relationships, and append-only revisions/audit records live in SQLite. Images are served only by a same-origin development handler with private/no-store headers and the media-read permission; raw storage keys are not exposed to components. Internal content and media are never read by storefront routes. Review statuses, including `approved_internal`, do not imply public or commercial approval. No AI generation or publication workflow is implemented.

### Management intelligence and reporting (Mission 10, local development)

Reporting has domain-owned contracts in `src/features/reporting/domain/`, a server-side `LocalReportingService` authorization layer, and a SQLite implementation at `src/data/sqlite/sqlite-reporting-data-source.ts`. Dashboards derive counts and timelines from persisted organisation, branch, staff, identity, content, media, governance, notification, and audit records. Branch dashboard data requires branch membership or explicit head-office scope; metric groups and activity are filtered by the caller's current module permissions. Consolidated dashboards and report/export endpoints require `reporting.read` and explicit head-office scope.

The reports API is development-only. Query filters are strictly parsed and bounded; CSV export applies the same authorization, caps exports at 10,000 rows, mitigates spreadsheet formula injection, and writes an access audit event. Migration 006 adds query indexes. No totals are manually maintained. Report definitions use UTC timestamps and expose their metric definitions in the interface. Mission 11 adds internal product-information record metrics to administration reports, subject to product-information read permission and branch associations. Reports still do not represent sales, customers, stock, money, or regulated commercial performance. This is a local development implementation, not production reporting.

The head-office overview, branch overview, `/head-office/reports`, and `/head-office/attention` are backed by these interfaces. Charts use accessible CSS visualizations with text equivalents. Summary and attention links remain subject to the same server-side permissions as their destinations.

### Visual Studio and digital assets (Mission 12, local development)

Visual Studio extends the existing protected content-media module and uses its SQLite metadata and private `.local/media/` file store; it does not create a second media database. `src/features/content-media/domain/` owns media, collection, technical-quality, and review contracts. The server-only `src/server/content-media.ts` remains the upload composition boundary. The head-office workspace has asset grid/list, search/filter, configurable collections, metadata/provenance/usage inspection, archive/restore, version relationships, technical constraints, and internal quality review. Collection and quality-management routes require an explicit head-office grant. Existing branch media access remains branch-scoped.

The browser-native canvas editor creates a new PNG derivative and stores its recorded transformation settings, dimensions, creator and source relationship. The original file is retained and its bytes are not overwritten. SHA-256 hashes identify exact duplicate files; alpha-channel inspection is a supported-format metadata heuristic. Supported headers and dimensions are validated server-side, with configured byte, dimension and pixel ceilings; this is not a complete image decoder, malware scan, color-management pipeline, or professional image-quality assessment. No AI image service is connected. Internal review is permission checked, assigned, separation-of-duties enforced, and append-only; “approved internally” is never publication, legal approval, or commercial permission. Public product information remains disconnected from internal asset visibility.

Desktop and mobile use the approved design foundation. Mobile uses compact responsive asset cards and controls; the editor remains a browser canvas rather than a production-grade touch editing suite. Local synthetic test images and test-created reviewers are development fixtures. No client-approved brand standards, regulated product imagery, public promotions, or rights claims are seeded.

- **Local now:** Next.js application with storefront fixtures, local SQLite management records, Vitest, and Playwright. No Docker, database server, credentials, or external service is needed.
- **Local persistence:** SQLite stores only the implemented organisation and branch profile slice. Its data is non-production and excluded from Git.
- **Future backend (optional):** PostgreSQL/Supabase remains a possible backend decision, requiring explicit client approval and a replaceable adapter. No Supabase project or stack is configured for active use.
- **Production later:** a hosting provider and any backend must be separately selected and approved; separate secrets, backups, monitoring, access control, and release procedures will be required.
- **GitHub later:** connect only with explicit authorization; use reviewed CI for checks and deployment after repository/branch protections are decided.

## Quality attributes and risks

- **Security:** strongest risks are cross-branch data exposure, unverified regulated workflows, and privileged-key misuse.
- **Integrity:** inventory and payment flows require concurrency-safe transactions and idempotent retries.
- **Availability:** no offline requirements or uptime targets are confirmed.
- **Privacy:** customer data fields, consent, retention, deletion, and data residency are open decisions.
- **Accessibility and responsive design:** use semantic markup, keyboard support, clear focus, responsive operations views, and test critical widths/zoom.
- **Maintainability:** one deployable monolith should keep the early system operable; extract services only for evidence-backed reasons.

## Customer presentation and hero carousel (Mission 13B.2, local development)

The customer home is a compact application shell with Home, Explore, Branches, and Account destinations. Phones use fixed app-style bottom navigation; wider screens use a compact top navigation. Branch picking stores only one of the four generic public placeholder ids and opens that placeholder's public information page. The customer route intentionally reads only the public fixture projection; it never projects the head-office branch address, contact fields, operating hours, or internal administrative status.

The hero carousel is a separate informational module under `src/features/hero-carousel/`, with domain contracts, request validators, a SQLite adapter, and a server composition boundary. The customer sees authorized public slides or, only in local development when there are none, four conspicuously watermarked neutral development illustrations. It does not render internal drafts or pending review content. Local fixtures and all workflow records remain development-only; no cannabis products, claims, prices, or promotional messages are in the carousel.

Head-office staff with explicit carousel permission use `/head-office/hero-carousel`. Images are selected from or uploaded into the existing protected media library. Asset media approval, slide review by an assigned reviewer, and a separate head-office publish grant are distinct steps. The reviewer cannot publish a slide they reviewed. Public API selection requires approved media, internal slide approval, explicit publication, enabled state, and no archive. All mutations use the existing development-only authenticated API and CSRF protections. Carousel revisions and review events are append-only and migration 012 defines the local schema. This workflow authorizes informational display inside the local application only; it does not activate commercial or regulated capabilities or certify image rights.
# Mission 13B.3 local neutral catalogue

The neutral demonstration merchandise module lives under `src/features/demo-catalogue/` and depends on `DemoCatalogueDataSource`. Its current SQLite adapter joins the existing internal product-information records, media library and branch associations with the explicitly synthetic demo listing table. It does not read or write regulated-product data and exposes no purchase workflow. Details are recorded in [Synthetic Catalogue and Inventory](SYNTHETIC_CATALOGUE_AND_INVENTORY.md).
## Isolated local commerce simulation

Mission 13B.4 adds a local-only customer journey over the synthetic neutral merchandise catalogue. Its domain contract lives under `src/features/local-simulation`, the SQLite adapter is `src/data/sqlite/sqlite-simulation-data-source.ts`, and server routes are in `src/app/api/dev/simulation`. The simulation never calls regulated commercial services or business transaction tables. See [`LOCAL_COMMERCE_SIMULATION.md`](LOCAL_COMMERCE_SIMULATION.md).
