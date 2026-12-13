# Nguni_Kush

Nguni_Kush is being developed locally as a customer-facing storefront and, over time, a modular monolith serving four independently operated branches and a central head office.

## Current direction

- Local development is active and does not require Docker, a container runtime, hosted database, or external service.
- The application uses Next.js App Router, React, and TypeScript.
- Business modules use domain types and replaceable data-access interfaces. Storefront concept content remains fixture-based; organisation, branch, identity and internal governance records use server-side local SQLite adapters.
- Local neutral-merchandise inventory test records use a separate domain contract and SQLite adapter. All four branch ledgers begin at zero; test quantities are persisted movements, not actual stock.
- The local neutral-merchandise commerce simulation persists per-account test baskets and immutable synthetic test orders in isolated SQLite tables. Its simulated outcomes do not create sales, payments, inventory movements, delivery or fulfilment records. See [`docs/LOCAL_COMMERCE_SIMULATION.md`](docs/LOCAL_COMMERCE_SIMULATION.md).
- The local system-administrator console at `/admin` provides account, status, branch membership, role/grant, safe diagnostics, fixture verification and administration audit workflows. It never displays environment values or credential material.
- Fixture branches, categories, and products are placeholders for UI and test development only. They do not represent the real business or actual inventory.
- PostgreSQL and Supabase are deferred, optional future backend decisions. No hosted database, container runtime, or external service is needed.
- Git is initialized locally on `main` with the project owner's GitHub repository configured as `origin`. No production credentials or services are configured. Routine synchronization follows [`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md); this does not include deployment.
- Cannabis-related commercial functions remain disabled. This preview does not support purchases, payments, order acceptance, delivery, collection, or commercial advertising.

## Requirements

Node.js 24.20.0 and npm 12.0.2 were present when the foundation was created. To start a fresh checkout:

```powershell
npm ci
npm run dev
```

### Open a workspace

Start the local development server with `npm run dev`, then open:

- Customer preview: `http://localhost:3000/`
- Branch management preview: `http://localhost:3000/branch`
- Head-office preview: `http://localhost:3000/head-office`
- Local workspace selector: `http://localhost:3000/workspace` (requires a signed-in development identity)
- Restricted local administration: `http://localhost:3000/admin` (requires the local system-administrator role)
- Head-office carousel manager: `http://localhost:3000/head-office/hero-carousel` (requires explicit head-office scope and carousel permission)
- Branch inventory test: `http://localhost:3000/branch/inventory?branchId=development-branch-01`
- Head-office inventory view: `http://localhost:3000/head-office/inventory`
- Synthetic customer basket: `http://localhost:3000/basket` (local customer-preview identity required)
- Synthetic checkout and test history: `/checkout`, `/orders` (local customer-preview identity required)
- Head-office simulation inspection: `http://localhost:3000/head-office/simulation-orders` (explicit head-office report permission required)

The management workspaces read and edit local organisation and branch records. Local identity, staff access and internal governance workflows are development-only. Branch context controls only the preview; it is not authentication or authorization. Compliance records, approvals and evidence describe internal review state only and do not verify legal authorization. Management API mutations are available only while running the Next.js development server. Nothing enables commercial workflows.

The customer, branch and head-office previews use distinct layouts. A compact **Local preview** menu switches between the development workspaces; it is a development convenience, not intended production customer navigation. On mobile, operational sections open through the workspace drawer and the bottom navigation shows core workspace destinations. Mission 05B established the provisional design system; Mission 13B's approved redesign direction now uses charcoal and deep forest surfaces, restrained olive accents, compact sans-serif type, and client-provided concept imagery clearly marked as unverified. Future screens should follow [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md), not introduce another visual direction.

### Local management database

Mission 10 adds permission-aware local dashboards, a management attention workspace, and nine administration/governance reports with validated filters and audited CSV export. These views query current local SQLite records. They do not include sales, inventory, customer or financial metrics and are not production reporting or legal compliance determinations. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) for data scope and authorization limits.

Mission 11 adds internal-only product information management at `/head-office/products`, with read-only branch references at `/branch/product-information`. Records, configurable categories and descriptive attributes, protected internal media references, branch associations, review history, and administrative metrics are stored locally in SQLite. They remain unpublished. Internal acceptance does not imply public use, commercial availability, legal permission, stock, or pricing. No public catalogue or sales workflow is implemented.

The application creates `.local/nguni-kush-development.sqlite` on first use using the libSQL client (`@libsql/client`). SQL migrations are versioned under `src/data/sqlite/migrations/`. Seed the four generic branch placeholders idempotently with:

```powershell
npm run db:seed
```

Seeding adds missing placeholders and preserves saved edits. The ignored `.local/` directory contains local development records only. It is not production-ready or backed up. Set `NGUNI_KUSH_DB_PATH` to use another local file path when needed.

### Provision proposed local test identities

For a new or existing local database, run the idempotent development-only provisioner in PowerShell:

```powershell
$env:NODE_ENV = 'development'
npm run db:provision-local
```

It skips existing usernames without changing passwords or roles, hashes passwords with scrypt, and saves newly generated credentials to a protected one-time local bundle. It does not persist plaintext passwords. Proposed role mapping is documented in [`docs/MISSION_13B_IMPLEMENTATION.md`](docs/MISSION_13B_IMPLEMENTATION.md); `client@...` is a provisional read-only auditor with access to synthetic head-office records, and should not be shared outside this local machine. No credential values are committed or included in the app.

New passwords are protected for the current Windows user with DPAPI and stored in the Git-ignored `.local/local-dev-credentials.dpapi.json` file. To display newly generated passwords once in a private local PowerShell terminal, run `npm run db:retrieve-credentials`; this removes the encrypted bundle after retrieval. Existing account passwords are never stored or recoverable, and the provisioner never resets them. Do not record the displayed passwords in project files, screenshots, or chat.

See the [Mission 13B.1 implementation report](docs/MISSION_13B1_IMPLEMENTATION.md) for the local account matrix, verified routes, screenshots, and actual test outcomes.

## Checks

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
```

The E2E server uses a dedicated local port, `.next-e2e` output, and a separate local SQLite test file; its startup, individual tests, and overall run have deadlines. On this machine, use the installed Chrome explicitly:

```powershell
$env:PLAYWRIGHT_CHROME_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run test:e2e
```

The responsive browser suite checks customer, branch and head-office views at 360, 390, 430, 768, 1024, 1440, and 1920 CSS pixels. It captures mobile and desktop views for all three workspaces in ignored `test-results/redesign-*.png` files.

## Project map

- `AGENTS.md` — engineering constitution.
- `docs/` — product, architecture, data, acceptance, engineering decisions/backlog, design standards, and unanswered client questions.
- `docs/DESIGN_SYSTEM.md` — approved provisional visual direction and reusable UI/UX standards.
- `docs/ENGINEERING_BACKLOG.md` — open accessibility, image performance, and development-indicator follow-ups.
- `src/app/` — routes, metadata, provisional design tokens, and the shared visual system.
- `src/features/storefront/` — storefront domain contracts, application use case, and UI.
- `src/features/product-information/` — internal unpublished product information contracts, validation, and workspace UI.
- `src/features/inventory/` — local neutral-merchandise inventory contracts and branch/head-office UI.
- `src/data/development/` — clearly identified storefront fixtures and their adapter.
- `src/data/sqlite/` — local SQLite management adapter, schema migrations, and seed data.
- `src/data/sqlite/sqlite-inventory-data-source.ts` — isolated SQLite inventory adapter with transactional movements and audit history.
- `src/server/` — server-side application composition roots; SQLite is never imported by client components.
- `src/lib/compliance/` — fail-closed commercial feature gates.
- `tests/e2e/` — browser-level journeys as they are implemented.

The `supabase/` directory is a dormant scaffold from the earlier foundation stage. It is not used by the application and is not required for local development. No Supabase stack has been started or connected.

## Data and product boundaries

The current storefront is a non-commercial development preview. It contains generic fixture product records and client-supplied concept images marked unverified; it contains no verified catalogue, prices, availability, or inventory. Only active administrative placeholder branch names and IDs are passed to its branch selector; internal addresses, contacts, and hours remain management-only. See [Architecture](docs/ARCHITECTURE.md), [Database design](docs/DATABASE_DESIGN.md), and [Open client decisions](docs/OPEN_CLIENT_DECISIONS.md).

Illustrative sample cards open a read-only detail dialog that preserves storefront context. `/products/[productId]` remains available for direct links. Both presentations use the same fixture-backed data boundary and expose no verified product data or commercial action.

The branch catalogue contract is separate from the design-sample gallery. In this stage, each known placeholder branch resolves to its own empty catalogue snapshot; unknown branch IDs resolve to no catalogue. This is not availability or stock information. The concept images remain gallery references and are never attached to branch listings.

The supplied product baseline and visual references inform the premium, botanical customer-facing direction. The supplied logo is used provisionally. Product and packaging photographs are local development concept fixtures only; embedded text and product details are unverified. No verified catalogue data or operational flows have been supplied.

Missions 13B.2–13B.5 provide the local customer presentation, managed neutral informational carousel, 40-item synthetic merchandise catalogue, neutral inventory test foundation, isolated local test-commerce simulation, integrated workspace navigation and safe local administration. All catalogue, stock, basket and order values are synthetic; regulated publication and commercial activity remain disabled. See [`docs/MISSION_13B_IMPLEMENTATION.md`](docs/MISSION_13B_IMPLEMENTATION.md), [`docs/SYNTHETIC_CATALOGUE_AND_INVENTORY.md`](docs/SYNTHETIC_CATALOGUE_AND_INVENTORY.md), [`docs/LOCAL_COMMERCE_SIMULATION.md`](docs/LOCAL_COMMERCE_SIMULATION.md), and the step-by-step [`docs/LOCAL_DEMO_GUIDE.md`](docs/LOCAL_DEMO_GUIDE.md).

The local system-administrator role is limited to identity and role administration; head-office business access requires a separately assigned head-office role. This boundary is enforced in SQLite migration 011 and server authorization.

The administration console also provides safe runtime/database diagnostics, disabled capability-gate status, synthetic fixture counts, an idempotent fixture verification action, and local access audit history. Fixture verification preserves saved records and cannot reset the local database. See [`docs/LOCAL_DEMO_GUIDE.md`](docs/LOCAL_DEMO_GUIDE.md) for secure account provisioning and workspace-specific testing journeys.

Internal branch/head-office content and media workspaces are available at `/branch/records`, `/branch/media`, `/head-office/content`, `/head-office/media`, and `/head-office/visual-studio`. These store clearly identified local-only drafts and images in migration-002 SQLite tables and ignored `.local/media/` files. The APIs and file delivery are development-only, require local identity/permission checks, and are not production identity or authorization workflows. Media provenance/review and Visual Studio comparison are internal records only; AI generation, public publication and commercial use are unavailable.

## Local staff identity and access

Staff and local account management are available at `/head-office/staff`; provisional roles and grants are at `/head-office/access`. Branch users with assigned access can use `/branch/staff` to view their assigned development staff. The first local administrator is created once at `/sign-in` with a developer-supplied display name, username, and password of at least 14 characters. No default credentials are seeded. Local passwords use salted scrypt verifiers; local sessions are revocable and expire. After sign-in, head-office grants open the head-office console, while branch-only accounts open an explicitly assigned branch; an account with no workspace assignment receives a clear message. These are replaceable development controls, not production-ready identity/security. Use synthetic staff data only. See [Open client decisions](docs/OPEN_CLIENT_DECISIONS.md) for production identity, role governance, privacy, and retention decisions still required.

The neutral synthetic merchandise preview is implemented locally. The proposal for a real/public production catalogue remains provisional; see [the catalogue architecture and UX proposal](docs/CATALOGUE_ARCHITECTURE_PROPOSAL.md) and the categorized [open client decisions](docs/OPEN_CLIENT_DECISIONS.md). Synthetic fixtures do not approve any production schema, products or commercial workflow.
# Synthetic merchandise preview

The local-only neutral merchandise catalogue is available at `/merchandise`. It contains 40 synthetic items with locally authored illustration assets and synthetic ZAR values for UI development. Every record is linked to internal product information and draft media. It is not a real client catalogue or an offer for sale. No purchases, payments, order acceptance or fulfilment are active. See [the catalogue and inventory notes](docs/SYNTHETIC_CATALOGUE_AND_INVENTORY.md).
