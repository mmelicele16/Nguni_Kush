# Mission 13B implementation record

This document records the local implementation scope and evidence. It is not a product acceptance certificate or production readiness claim.

## Implemented in this stage

- Integrated local sign-in improvements: password visibility, safe relative return paths, email-form usernames, expired-session notice handling, and a current local account profile/workspace list.
- Added `/account`, `/workspace`, and system-administrator-only `/admin` destinations. `/admin` reuses the existing identity and staff/role controls; it does not expose secret values.
- Added customer shortcuts for Home, Explore, Branches, and Account. Branch detail can persist the selected preview branch. Public output remains limited to the public placeholder fixture because internal branch fields have no public-display authorization field.
- Added additive SQLite migration 009 for a `customer-preview` no-permission role and a local neutral-merchandise inventory ledger. The first seed creates five synthetic item references across four development branches with zero stock; conflict-safe seeding does not overwrite quantities or thresholds.
- Added branch-scoped and head-office inventory screens, server-only SQLite adapter, strict development-only API validation, permission/branch scope checks, transactional updates, low-stock thresholds, append-only movements, and audit events.
- Added adapter and browser regression tests for inventory seed integrity, atomic movement rejection, workspace/account route integration, and unauthenticated denial.
- Restricted the one-time system-administrator role to local identity and role administration. A separate head-office grant is now required for organisation and branch business data.

## Mission 13B phase status

| Phase | Status | Notes |
|---|---|---|
| 1. Preserve existing investment | PASS | Existing routes, adapters, migrations, permissions, and documentation were inspected; `v0.6.0-local` exists and remains preserved. |
| 2. Authentication experience | PASS, local only | Sign-in, sign-out, session/expiry handling, account profile, safe return paths, and authorized workspace selection are integrated. This is not production identity. |
| 3. Development identity provisioning | PARTIAL | Idempotent development-only provisioner maps proposed accounts to current roles and hashes random one-time passwords. It was not run here, so no generated credentials are reported. |
| 4. Routing and discoverability | PARTIAL | Main customer, branch, head-office, workspace, and local admin entry points exist. Not every existing module has complete route-by-route browser coverage. |
| 5. Visual redesign | PASS, representative surfaces | Charcoal/forest surfaces, restrained olive accents, compact sans-serif typography, rectangular image treatment, and responsive navigation are applied. Dev indicator overlap remains open. |
| 6. Customer application shell | PASS, preview only | Home, Explore, Branches, corporate information, and Account navigation are present; no commerce controls are active. |
| 7. Managed hero carousel | NOT IMPLEMENTED | No carousel CRUD, image review/publication lifecycle, or public slide behavior. |
| 8. Branch experience | PARTIAL | Branch selection/context and placeholder branch detail exist. Public operating hours/contact/approved branch-image management is unavailable because no public-field policy or verified branch facts exist. |
| 9. Neutral 40-record PIM dataset | NOT IMPLEMENTED | No 40-record dataset or unique per-record gallery assets. Existing five client-supplied images remain unverified concept references. |
| 10. Neutral inventory foundation | PASS, local technical fixture | Branch-scoped zero-initialized neutral items, receipts/adjustments/counts, history, auditing, and head-office view are implemented; this is not actual stock. |
| 11. Neutral commerce simulation | NOT IMPLEMENTED | No basket, checkout validation, simulated payment outcomes, order history, or order inspection. |
| 12. Branch management console | PARTIAL | Existing branch workspace modules are integrated, including inventory; complete navigation to all requested notifications/reports and all acceptance paths is not verified. |
| 13. Head-office console | PARTIAL | Existing content, products, media/Visual Studio, staff/access, governance, reporting, branches, and inventory are linked. Carousel management is absent and exhaustive module workflow testing is incomplete. |
| 14. Administration console | PARTIAL | Local identity and role controls are available at `/admin`; dataset administration and local environment diagnostics are not implemented. |
| 15. Visual Studio integration | PARTIAL | Existing Visual Studio/media storage and PIM media references are retained and discoverable; end-to-end linking across every requested content and asset workflow is incomplete. |
| 16. Complete interaction integration | PARTIAL | Covered navigation and workflows have tests; the full visible-control audit and all deferred destinations are not complete. |
| 17. Local startup | PASS, documented | README records database seed, local provisioning, startup, and entry routes. No external services are required. |
| 18. Verification | PARTIAL | Unit/type/lint/build pass. Full Playwright run was 36/37; a focused rerun passed the isolated failure, but the complete suite was not clean and was not repeated after the final CSS-only changes. |
| 19. Visual evidence | PARTIAL | Customer, branch, management, and responsive captures exist; the complete requested route/screen inventory is not captured. |
| 20. Handover | PASS, with limitations | This document and the final report identify implemented work, evidence, and unresolved scope. No automatic acceptance or production readiness is claimed. |

Mission 13B therefore remains **incomplete** and must not be treated as a gate to Mission 14.

## Development identity mapping proposal

The proposed local-only account names are handled by `scripts/provision-local-identities.mjs`. This mapping is an implementation assumption for disposable test access, not an approved production role model:

| Proposed identity | Provisional local role | Scope |
|---|---|---|
| `customer@ngunikush.test` | `customer-preview` | Customer preview only; no management permission |
| `client@ngunikush.test` | `read-only-auditor` | Head-office read-only access to local synthetic records |
| `store@ngunikush.test` | `branch-operator` | Development Branch 01 only |
| `admin@ngunikush.test` | `system-administrator` | Local identity and role administration only |
| `headoffice@ngunikush.test` | `head-office-administrator` | Provisional head-office administration |

The script skips existing usernames without resetting passwords or changing grants. It is gated on `NODE_ENV=development`, generates a unique strong password for every new account, stores salted scrypt verifiers only in SQLite, and prints a new password once to the local terminal. The terminal output must be copied to a private password manager and cleared from scrollback. This is a provisional local identity mapping, not production access policy.

## Not implemented in this stage

- Managed corporate hero carousel (CRUD, image association, review/publication workflow, and public carousel behavior).
- Forty-record synthetic PIM dataset with individually generated neutral image assets.
- Neutral simulated basket, checkout, payment outcome, persistent test order history, and order inspection.
- Full module navigation and complete end-to-end acceptance coverage across every governance, reporting, Visual Studio, staff, and content action.
- Native Chrome 200% zoom verification (Mission 13 Criterion 17 remains NOT VERIFIED and is carried into Mission 14).

No data above should be represented as real branch information, inventory, products, commercial activity, permissions, or legal status. Existing storefront concept imagery remains client-supplied reference material, not a verified product catalogue.

## Verification evidence

Verification was performed locally on 29 November 2026. No hosted services or external infrastructure were used.

| Check | Result | Evidence / limitation |
|---|---|---|
| TypeScript | PASS | `npm run typecheck` completed successfully after the final UI changes. |
| Lint | PASS | `npm run lint` completed successfully after the final UI changes. |
| Unit tests | PASS | `npm test -- --reporter=dot`: 26 files and 125 tests passed. |
| Production build | PASS | In PowerShell, `$env:NEXT_DIST_DIR='.next-build-m13b-final'; npm run build` completed; Next generated all 65 static pages. The restricted sandbox attempt first failed creating a generated route directory with `EPERM`; the same command succeeded using the approved local workspace-write mechanism. Generated `tsconfig.json` include entries were removed afterward. |
| Full Playwright run | PARTIAL | 37 tests ran: 36 passed and one compliance navigation assertion failed in the full run. The same navigation test passed in a focused isolated rerun (2/2 in that target); this does not erase the full-suite failure. The run also logged a low-disk cache-write warning. |
| Focused visual/browser checks | PASS | The first redesign browser set passed 6/6. After the heading copy update, auth setup and responsive tests passed 2/2. Staff desktop/mobile workflow checks passed 3/3 after the dark management styling. A later screenshot-only staff rerun did not start a browser test within the observed window and was interrupted; it is not counted as passing. The complete Playwright suite was not rerun after the final CSS-only refinements. |
| Responsive screenshot review | PARTIAL | Customer desktop, branch selection/responsive, head-office overview, and staff desktop/mobile screenshots were inspected from ignored `test-results/` output. The Next development indicator still overlaps a mobile customer control. Screenshot folders are local test artifacts and are not committed. |
| Hydration warning | OPEN | System Chrome again showed an extra `caret-color: transparent` attribute on form elements. Source remains unconfirmed; no speculative code change was made. |
| Image/LCP warning | OPEN | Next continued to report the illustrative product image hint. No measured production LCP claim is made. |
| Native Chrome zoom | NOT VERIFIED | Mission 13 Criterion 17 remains outstanding. The required manual procedure is to open the local storefront in native Chrome, set page zoom to 200% (Ctrl + `+` until 200% or Chrome menu → Zoom), then inspect customer, branch, and head-office critical screens for clipped controls, horizontal overflow, and operable navigation; record the browser/version, routes, viewport, and result. |

### Local startup and route entry points

Run `npm run db:seed`, start the app with `npm run dev`, and open the local URL printed by Next.js (normally `http://localhost:3000/`). For disposable development identities, set `NODE_ENV=development` and run `npm run db:provision-local`. New credentials are placed in a DPAPI-protected, Git-ignored `.local/local-dev-credentials.dpapi.json` bundle that is ACL-restricted to the current Windows user. Run `npm run db:retrieve-credentials` once in a private local PowerShell terminal to display and remove the bundle. Existing accounts are skipped without password or role changes. The credentials cannot be recovered after the one-time retrieval; existing account passwords are never stored.

### Mission 13B.1 verification addendum

- Added a customer-facing sign-in link and an authenticated customer account dialog with account profile, workspace selector, and sign-out actions. Management account dialogs already expose those controls; sign-out now uses Next client navigation and reports failures accessibly.
- `/admin` now links to real in-page account/role sections rather than restricted head-office destinations. Head-office branch detail has an explicit loading boundary.
- The local development provisioner creates the requested five identities only when absent. It assigns server-enforced provisional roles: customer preview; read-only auditor for client review; branch operator assigned only to `development-branch-01`; system administrator; and head-office administrator. These identities are local development fixtures, not production identity or role decisions.
- System Chrome verified all five accounts: sign-in, assigned landing route, account profile, session after reload, inaccessible workspace direct URLs, and sign-out. Invalid credentials were rejected with HTTP 401. Unauthenticated protected URLs redirect to local sign-in; access-denied authenticated pages render the exact Next.js not-found screen with no workspace content. The 200 response status on streamed not-found screens reflects the app's Suspense/streaming behavior and does not disclose the protected workspace.
- Targeted Playwright results: internal draft/media archive flow **PASS**; public information flow **PASS**; head-office branch directory/detail navigation and update **PASS** when rerun alone. The first combined run timed out waiting for the branch-save success message while the isolated test database showed the update had committed; the bounded isolated rerun completed normally. No test assertions or retries were changed.
- System Chrome screenshots from authenticated journeys are in the ignored local `test-results/mission13b1/screenshots/` folder. They cover customer preview, branch workspace, client reviewer, head-office administrator, and system administration.
- The existing unit suite verifies disabled identity rejection and active-session invalidation. Full local quality checks and exact invocation results are recorded in the [Mission 13B.1 implementation report](MISSION_13B1_IMPLEMENTATION.md).

| Experience | Route |
|---|---|
| Customer preview | `/` |
| Sign-in | `/sign-in` |
| Customer account | `/account` |
| Authorized workspace selector | `/workspace` |
| Branch workspace and modules | `/branch`, `/branch/settings`, `/branch/staff`, `/branch/records`, `/branch/media`, `/branch/compliance`, `/branch/product-information`, `/branch/inventory`, `/branch/activity` |
| Head-office workspace and modules | `/head-office`, `/head-office/branches`, `/head-office/products`, `/head-office/inventory`, `/head-office/visual-studio`, `/head-office/media`, `/head-office/content`, `/head-office/staff`, `/head-office/access`, `/head-office/compliance`, `/head-office/approvals`, `/head-office/reports`, `/head-office/audit`, `/head-office/settings` |
| Restricted local system administration | `/admin` |

System administrator has local identity/role administration only. The separately granted head-office role is required for business data. Route visibility is not authorization. All routes and credentials remain local development previews.

### Screenshot evidence

The following ignored local files were confirmed to exist. They are not checked into Git:

- `test-results/mission13b-visual2/mission13-customer-experie-8991d-and-is-reflected-in-context-desktop-chromium/mission13-storefront-desktop-chromium.png` — customer desktop visual review.
- `test-results/mission13b-run-01/m13b-23-mission13-storefront-mobile-chromium.png` — customer mobile.
- `test-results/redesign-head-office-1440.png` and `test-results/redesign-head-office-390.png` — head-office desktop/mobile.
- `test-results/mission08-staff-desktop-desktop-chromium.png`, `test-results/mission08-staff-desktop-mobile-chromium.png`, and `test-results/mission08-staff-mobile.png` — staff desktop/mobile workflow captures.

These do not constitute the complete Mission 13B screenshot set requested in Phase 19; sign-in, workspace selector, account, branch dashboard, internal PIM, inventory, carousel, Visual Studio and simulated commerce captures remain incomplete or unavailable because some screens/workflows were not implemented.

### Mission completion boundary

This is a partial local implementation checkpoint, not full Mission 13B acceptance or production readiness. The managed hero carousel, approximately 40-record synthetic PIM/image seed, neutral simulated basket/checkout/payment/order journey, full system-console environment/data diagnostics, and exhaustive route-by-route interaction and screenshot coverage remain unimplemented. The original product, legal, privacy, branch-publication, and commercial requirements remain unresolved where tracked in `docs/OPEN_CLIENT_DECISIONS.md`. The application does not enable real purchases, regulated publication, payments, or fulfilment.

The Mission 13 Criterion 17 manual zoom verification remains NOT VERIFIED. Existing Mission 13 accessibility, hydration, image-performance, PDF preview, Visual Studio accessibility/performance, and development-indicator backlog items remain open in `docs/ENGINEERING_BACKLOG.md`.
