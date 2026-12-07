# Mission 13B implementation record

This document records the local implementation scope and evidence. It is not a product acceptance certificate or production readiness claim.

## Current status addendum — 7 December 2026

The phase table and test record below were written before the 13B.2–13B.5 integration work finished and have been reconciled against current `main` (`8cf4dc6`, PR #23). The managed informational carousel, neutral forty-item PIM dataset, isolated test commerce simulation, administration diagnostics and integrated navigation are implemented. The current full System Chrome Playwright suite passes 51/51; Vitest passes 36 files/151 tests; TypeScript, lint and an isolated production build pass (81 generated routes). The exact historical 29 November results below are retained as historical evidence only. Native Chrome 200% zoom remains NOT VERIFIED; hydration and image performance observations remain open in `ENGINEERING_BACKLOG.md`. This update does not certify production readiness or commercial activation.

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
| 3. Development identity provisioning | IMPLEMENTED, local only | Development-only provisioner maps proposed accounts to roles and hashes unique one-time passwords. It is not production identity; this record does not claim newly provisioned credentials. |
| 4. Routing and discoverability | IMPLEMENTED | Customer, branch, head-office, workspace, and local admin entry points are integrated; the complete System Chrome regression passes. This is not proof that every visible control was manually audited. |
| 5. Visual redesign | PASS, representative surfaces | Charcoal/forest surfaces, restrained olive accents, compact sans-serif typography, rectangular image treatment, and responsive navigation are applied. Dev indicator overlap remains open. |
| 6. Customer application shell | PASS, preview only | Home, Explore, Branches, corporate information, and Account navigation are present; no commerce controls are active. |
| 7. Managed hero carousel | IMPLEMENTED, informational | Authorized management CRUD, image selection, preview, ordering, enable/archive/restore and public informational display are integrated; commercial promotion remains disabled. |
| 8. Branch experience | IMPLEMENTED, local preview | Branch selection/context and placeholder detail work. Public display of real contact/hours/images still requires client-confirmed facts and policy. |
| 9. Neutral 40-record PIM dataset | IMPLEMENTED, synthetic | Forty distinct neutral merchandise records and individual local demonstration imagery are available; none represents actual client products or stock. |
| 10. Neutral inventory foundation | IMPLEMENTED, local synthetic fixture | Branch-scoped receipts/adjustments/counts, history, auditing, and head-office visibility are implemented; this is not actual stock. |
| 11. Neutral commerce simulation | IMPLEMENTED, development only | Basket, checkout validation, simulated outcomes, persistent test-order history and authorized inspection are implemented; no real payment or fulfilment. |
| 12. Branch management console | IMPLEMENTED, local | Existing branch workspace modules, including inventory, are connected; full browser regression passes. |
| 13. Head-office console | IMPLEMENTED, local | Content, products, media/Visual Studio, staff/access, governance, reporting, branches, inventory, carousel and simulated-order inspection are discoverable. |
| 14. Administration console | IMPLEMENTED, local | Account/role controls, dataset management and safe environment diagnostics are available at `/admin`; no secrets are displayed. |
| 15. Visual Studio integration | IMPLEMENTED, local | Existing protected media, PIM references and image review workflows are integrated; accessibility/performance review remains open. |
| 16. Complete interaction integration | AUTOMATED REGRESSION PASS | The current 51-test System Chrome suite covers integrated customer and management journeys; no claim is made that every control has been manually reviewed. |
| 17. Local startup | PASS, documented | README records database seed, local provisioning, startup, and entry routes. No external services are required. |
| 18. Verification | PASS, automated checks | Current full Playwright 51/51; Vitest 36 files/151 tests; TypeScript, lint and production build pass. Native zoom remains a separate NOT VERIFIED manual check. |
| 19. Visual evidence | PARTIAL | Local browser screenshots exist under ignored verification folders; this document does not assert a complete, manually reviewed screen inventory. |
| 20. Handover | PASS, with limitations | This document and the final report identify implemented work, evidence, and unresolved scope. No automatic acceptance or production readiness is claimed. |

Automated local implementation and regression are complete for the modules above. Acceptance of native zoom and the remaining engineering backlog is still outstanding. Client activation decisions and production readiness remain separate and unresolved.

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

## Outstanding verification and client dependencies

- Native Chrome 200% zoom verification (Mission 13 Criterion 17 remains NOT VERIFIED and is carried into Mission 14).
- Full manual audit of every visible navigation control and complete route-by-route idle observation.

No data above should be represented as real branch information, inventory, products, commercial activity, permissions, or legal status. Existing storefront concept imagery remains client-supplied reference material, not a verified product catalogue.

## Verification evidence

Historical verification snapshot: 29 November 2026. No hosted services or external infrastructure were used. See the current status addendum above for subsequent regression results.

| Check | Result | Evidence / limitation |
|---|---|---|
| TypeScript | PASS | `npm run typecheck` completed successfully after the final UI changes. |
| Lint | PASS | `npm run lint` completed successfully after the final UI changes. |
| Unit tests | Historical PASS | `npm test -- --reporter=dot`: 26 files and 125 tests passed at that checkpoint. |
| Production build | Historical PASS | Isolated optimized build generated 65 static pages at that checkpoint; current build result is in the addendum. |
| Full Playwright run | Historical PARTIAL | At that checkpoint 37 tests ran: 36 passed and one compliance navigation assertion failed. The isolated rerun did not erase this historical full-run result; the current full suite result is in the addendum. |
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

These are examples of retained visual evidence, not a complete manually reviewed screen inventory. The latest Playwright regression also preserves per-test screenshots and traces under ignored local output; those artifacts are not tracked and were not all manually inspected in this documentation update.

### Mission completion boundary

This is a local implementation checkpoint, not production readiness or commercial authorization. The managed informational carousel, forty-record synthetic PIM/image seed, neutral simulated basket/checkout/payment/order journey, and system-console environment/data diagnostics are implemented. Exhaustive manual route/control and screenshot review remains incomplete. Original product, legal, privacy, branch-publication, and commercial requirements remain unresolved where tracked in `docs/OPEN_CLIENT_DECISIONS.md`. The application does not enable real purchases, regulated publication, payments, or fulfilment.

The Mission 13 Criterion 17 manual zoom verification remains NOT VERIFIED. Existing Mission 13 accessibility, hydration, image-performance, PDF preview, Visual Studio accessibility/performance, and development-indicator backlog items remain open in `docs/ENGINEERING_BACKLOG.md`.
