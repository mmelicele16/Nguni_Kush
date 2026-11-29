# Acceptance criteria

## Mission 02 foundation

- [x] Repository constitution governs product boundaries, coding, security, data isolation, finance/inventory integrity, audit, testing, UI, Git, docs, and agent use.
- [x] Product and architecture docs distinguish confirmed scope from assumptions and open decisions.
- [x] Four-branch organization, explicit head-office scope, and consolidated reporting are represented in the architecture.
- [x] Planned product modules, including the proposed Visual Studio, are documented without implementing their workflows.
- [x] Compliance safeguards state that regulated commercial functions are disabled until requirements and permissions are verified; no legal approval is claimed.
- [x] Next.js App Router, React, TypeScript, Vitest, and Playwright are configured in the local project foundation.
- [x] The only application surface is a static, non-commercial foundation preview. No external service or real credential is connected.
- [x] A code-level registry fails closed for regulated commercial capabilities.
- [x] Checks are run and their exact outcomes are reported.

## Foundation preview quality

- The page labels its design as provisional and does not display fabricated business records.
- The page explains that operational/commercial functions are inactive rather than offering nonfunctional commerce controls.
- Layout is mobile-first, adapts at larger widths, uses semantic headings and a single clear information hierarchy, and remains readable without remote fonts or images.
- Design tokens are centralized and do not imply a final brand identity.

## Gate for future business features

A business module is not accepted until it has module-specific client-approved criteria; server-side authorization; tests against its active data adapter, including denied branch scopes; explicit head-office tests where relevant; audit behavior for sensitive actions; defined error/empty/loading/disabled states; and relevant unit and end-to-end coverage. Database grants/RLS and database tests apply if a database backend is selected later.

## Mission 09 — local internal governance

| Criterion | Local status | Verification evidence |
|---|---|---|
| Create/edit scoped compliance records; records survive SQLite restart | Implemented | SQLite migration 005 and adapter persistence tests |
| Configurable categories, filters, archive/restore, revision history | Implemented | Local governance APIs, versioned audit history and workspace controls |
| Upload/signature/size validation, private retrieval, replace/withdraw, review notes | Implemented | Evidence validator, generated private storage keys and protected handlers |
| Submit, assign reviewer, request changes, resubmit, internal accept/reject | Implemented | Version-checked transactional state transitions and local route tests |
| Separate creator/submitter from reviewer; assigned reviewer only decides | Implemented | Server route and adapter checks, API regression tests |
| Branch records and evidence are isolated; org scope requires head office | Implemented | Stored-record authorization and negative route tests |
| Notifications are persistent, per-user, date-driven, deduplicated per record/date, and navigable | Implemented | SQLite notification table, record-specific dedupe regression and desktop/mobile workflow tests |
| Internal decision/evidence does not activate a commercial capability | Implemented | Gate registry remains hard-coded fail-closed; tests cover all gate IDs |
| Existing content/media/staff flows, responsive layouts, evidence preview, notifications and governance browser workflow | PASS | Full desktop/mobile Playwright suite passed; targeted governance rerun also covers protected PDF inline response and image rendering |

Mission 09 delivers a local development workflow only. It does not verify legal requirements, authorize real activity, provide production identity/evidence retention, or enable regulated commercial operations. Detailed execution results must be reported with the code review; “implemented” is not a production approval.

### Mission 09 verification record (28 November 2026)

| Check | Command / evidence | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) after rerun; first run raced with Playwright removing `test-results` and returned `ENOENT` |
| Unit and SQLite integration tests | `npm test -- --reporter=dot` | PASS: 16 files, 75 tests (includes same-date notification deduplication and evidence preview loading/error/unsupported/PDF states) |
| Production build | `NEXT_DIST_DIR=.next-build-m09a-verified npm run build` | PASS (exit 0), all 43 routes generated in isolated ignored output; no dynamic filesystem tracing warning after restricting and validating private evidence keys |
| Production-mode route checks | Built local app on `127.0.0.1:3192` with an isolated temporary SQLite/media directory; GET records, record detail, and direct evidence file paths | PASS: each development governance route returned HTTP 404. API integration also verifies production mode returns 404 for mutations, uploads, notifications, and a valid evidence record path before file access |
| Full Playwright suite | `npx playwright test --global-timeout=360000 --workers=1` using installed Chrome, local port 3200 and isolated E2E server | PASS: 20/20 tests across local auth setup, desktop Chromium, and mobile Chromium (2.7 minutes). Includes existing Mission 06–08 flows and governance: local reviewer provisioning, self-assignment denial, assigned-reviewer enforcement, request changes, amendment, resubmission, internal acceptance, audit history, archive/restore, notifications, private PDF/image preview, and responsive layouts |
| Focused governance browser reruns | `npx playwright test tests/e2e/mission09-governance.spec.ts --project=desktop-chromium --project=mobile-chromium --global-timeout=180000 --workers=1` | PASS: 3/3 including auth setup; validates the full governance review workflow and PDF/image preview contracts on both viewport projects |
| Responsive screenshots | `test-results/mission09-*` | Captured and visually reviewed `mission09-compliance-mobile-{desktop,mobile}-chromium.png` (register), `mission09-record-detail-{desktop,mobile}-chromium.png`, `mission09-approval-queue-{desktop,mobile}-chromium.png`, `mission09-evidence-preview-{desktop,mobile}-chromium.png`, `mission09-review-history-{desktop,mobile}-chromium.png`, `mission09-notifications-{desktop,mobile}-chromium.png`, and `mission09-branch-compliance-{desktop,mobile}-chromium.png`. Files are ignored local test artifacts, not source-controlled product assets. Headless Chrome's PDF plugin surface is not visually legible in a screenshot; download remains available. |
| Diff whitespace check | `git diff --check` | PASS (exit 0; Git reports normal LF-to-CRLF working-copy notices) |

The first browser attempt timed out before Playwright setup because loopback server startup was blocked in the restricted sandbox; rerunning the same local test command with permission for local loopback succeeded. Two subsequent test-only locator issues (non-unique notification title/open link) were corrected by scoping assertions to the record reminder, after which the complete 20-test suite passed. Production route checks used only local temporary files and services. No hosted service was used or configured.

The production build was first attempted against the shared `.next` directory while a local preview could use that output; that attempt failed with `EPERM` during prerender. Building into an isolated output directory passed. The evidence adapter's filesystem calls use validated generated filenames under a fixed private local directory and explicit Turbopack ignore annotations; the isolated build then completed without tracing warnings. This is a local adapter safeguard, not a production storage decision.

System Chrome still emits a hydration mismatch warning showing `style={{caret-color:"transparent"}}` inserted on form controls but absent from server markup. Repository source contains no such style. The warning's injector is not conclusively identified; no speculative application workaround was added. Next also reports an LCP hint for the above-fold illustrative storefront image. Both are tracked in `docs/ENGINEERING_BACKLOG.md`.

Any regulated commercial module additionally requires documented evidence and client approval for its scope, limitations, and review date. A local mock does not satisfy this gate.

## Mission 10 — local management intelligence and reporting

| # | Criterion | Verification evidence / status |
|---|---|---|
| 1 | Head-office dashboard metrics are derived from persisted records and update on source changes | SQLite reporting adapter and integration tests; final verification results recorded below |
| 2 | Branch dashboard reflects the selected authorized branch and only permitted data | `LocalReportingService` membership/head-office checks and permission-filtered metrics; SQLite/API tests |
| 3 | Date, branch, status, search, sorting and pagination work with strict filter validation | Reporting filter and adapter tests; browser report workflow |
| 4 | CSV export is authorized, scoped, formula-safe, bounded and audited | API/CSV regression tests and access audit record assertions |
| 5 | Empty datasets and small/larger synthetic datasets are represented accurately | Adapter tests use empty/current records and 120 explicitly synthetic in-memory staff rows |
| 6 | Attention items reflect actionable persisted review, date, profile, media and notification records | SQLite adapter tests and desktop/mobile attention workspace journey |
| 7 | Account disablement and revoked permissions are immediately enforced on reporting requests | API test disables a live local account and verifies its active session can no longer read reports |
| 8 | Reporting indexes are introduced only for observed query patterns and migrations remain forward-only | SQLite migration 006 adds targeted indexes; migration suite verifies ordered schema history |
| 9 | Mobile and desktop dashboards/reports remain usable without horizontal overflow | Mission 10 Playwright screenshots and viewport assertions; final result below |
| 10 | Financial, sales, inventory, customer, and regulated commerce metrics remain absent | Report definitions and dashboard adapter use only local administration/content/media/governance records; regulated gates remain fail-closed |

Mission 10 reports are local development intelligence, not financial reporting or legal compliance evidence. Values derive from this machine's SQLite records, which may include synthetic development fixtures. They must not be used as operational or legal determinations.

### Mission 10 verification record

**Final verification (29 November 2026):**

| Check | Command / evidence | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0; no warnings) |
| Unit and SQLite integration tests | `npm test -- --reporter=dot` | PASS: 19 files, 90 tests; includes report contracts, filters, accuracy, scopes, pagination, synthetic-scale fixture, export security/audit, SQLite migration 006, and reporting API authorization/session invalidation |
| Production build | `$env:NEXT_DIST_DIR='.next-build-m10-final'; npm run build` | PASS (exit 0); 45 App Router routes generated, including reporting API, reports and attention. Used isolated ignored output after the sandboxed output-directory attempt returned `EPERM`. |
| Focused Mission 10 browser checks | `npx playwright test tests/e2e/mission10-reporting.spec.ts --global-timeout=180000 --workers=1` with installed Chrome and isolated local SQLite | PASS: 3/3 including setup; desktop and mobile dashboard, attention, report filtering, branch dashboard, and mobile overflow. |
| Branch detail navigation regression | `npx playwright test tests/e2e/management-workflows.spec.ts --grep 'organisation and branch edits persist' --global-timeout=90000 --workers=1` | PASS: 2/2 including setup. Dynamic detail navigation is no longer prefetched on the directory link; existing branch edit and synchronization assertions pass. |
| Mission 09 reviewer regression | `npx playwright test tests/e2e/mission09-governance.spec.ts --project=desktop-chromium --project=mobile-chromium --global-timeout=180000 --workers=1` | PASS: 3/3 including setup after adding an explicit wait for the async review transition before entering the next decision reason. No permission or outcome assertion was weakened. |
| Full Playwright regression suite | `npx playwright test --global-timeout=420000 --workers=1` with installed Chrome and isolated local SQLite | PASS: 22/22 across local-auth setup, desktop Chromium, and mobile Chromium (3.6 minutes). Covers existing customer, branch, organization, staff, content/media, governance and responsive journeys plus Mission 10 reporting. |
| Responsive screenshots | `test-results/mission10-*.png` | Captured and visually reviewed head-office dashboard, attention, report and branch dashboard at desktop and mobile viewports. Mobile Mission 10 test asserts no horizontal overflow. Artifacts are ignored local test output. |
| Diff whitespace | `git diff --check` | PASS (exit 0; only Git's LF-to-CRLF working-copy notices). |

The first full browser run exposed a real branch-detail navigation issue and two selector mismatches; setting `prefetch={false}` on the dynamic branch-detail links resolved the navigation issue. A legacy Mission 09 browser test also raced its async review action and decision-reason entry; the test now waits for the server-confirmed state transition. The first full run additionally found two test locator wording/strictness issues; those selectors now match the rendered accessible interface. The final full 22-test run passed. This history is retained; no tests were weakened.

**Known browser diagnostics:** System Chrome still reports the injected `style={{caret-color:"transparent"}}` hydration mismatch on form inputs, which is absent from repository markup. It is tracked as HYD-01; the injector has not been conclusively identified. The Next.js illustrative image LCP hint for `/development-fixtures/illustrative-product-02.webp` persists and remains tracked as PERF-01. No speculative workaround was introduced. Framework development indicator polish remains UX-02.

## Verification record

Run at Mission 02 completion and replace this table with actual results:

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | Passed (exit 0) |
| Lint | `npm run lint` | Passed (exit 0; no warnings on final run) |
| Unit tests | `npm run test` | Passed: 1 file, 1 test |
| Production build | `npm run build` | Passed; `/` and `/_not-found` statically generated |
| Playwright E2E | No journey implemented in this foundation | Not run by scope; Playwright configured |

Playwright browser binaries were not installed or exercised in this mission.

## Mission 03 storefront foundation

- [x] Local development is active and does not depend on Supabase, Docker, a container runtime, a hosted database, or external services.
- [x] A domain-owned storefront read contract is implemented and receives its adapter through one application composition point.
- [x] The read-only development adapter returns explicitly identified fixtures with four generic placeholder branches, generic categories, and illustrative products.
- [x] The storefront supports branch selection, category filtering, illustrative item details, and loading, error, and empty states.
- [x] The interface clearly marks the preview as non-commercial and provides no purchase, payment, order acceptance, delivery, collection, or commercial advertising action.
- [x] TypeScript, lint, unit tests, and production build pass. Seven unit/component tests pass across four files.
- [ ] Browser-based responsive review — unavailable: Playwright browser discovery failed in the sandbox, and the CUA runtime could not initialize. No browser binary was installed.

## Mission 04 illustrative detail slice

- [x] A product-detail read is requested through the domain-owned data-source contract, with no fixture/database logic in the page or feature UI.
- [x] The local adapter resolves known illustrative fixture IDs and returns `null` for unknown IDs.
- [x] A dedicated responsive detail route exists for direct links; unknown IDs render the framework not-found experience.
- [x] Detail copy and presentation identify the sample as development-only and provide no price, product claim, availability or commercial action.
- [x] Tests cover the application lookup contract, fixture lookup behavior, card links and detail presentation.
- [ ] Responsive browser review — not available in this environment; no browser runtime was installed or launched.

## Client visual references

- [x] The client-supplied logo is identified as provisional local-preview artwork and remains replaceable.
- [x] The storefront palette follows the supplied olive, charcoal, warm ivory, and muted brass direction.
- [x] Supplied product/packaging images appear only as local development concept fixtures with visible unverified-content disclosures; they are not represented as verified catalogue listings.
- [ ] Visual review at mobile and desktop widths is still pending. The browser-control runtime could not initialize; local HTTP checks verify page responses only and do not substitute for visual review.

## Mission 06 read-only product experience card

- [x] Product title and detail controls open the selected sample in a semantic native dialog without leaving the storefront.
- [x] The dialog is styled as a full-screen mobile sheet and centered desktop panel, with a visible close control and native Escape handling.
- [x] Closing preserves the current category filter and storefront context.
- [x] Dialog and direct detail route show the same unverified image disclosure and no price, availability, or commercial actions.
- [x] Component tests cover opening, closing, and preserved filter state.
- [ ] Visual review at narrow and wide widths remains pending because browser automation did not initialize.

## Mission 07 branch catalogue foundation

- [x] Branch catalogue reads pass through the domain-owned data-access contract and the existing server composition point.
- [x] Each known placeholder branch receives an empty, correctly scoped development catalogue; unknown branch IDs return no catalogue.
- [x] Catalogue entries have no price or availability state, and concept image fixtures are not assigned as branch listings.
- [x] The storefront shows a branch-specific empty catalogue state and visibly distinguishes the design samples from branch listings.
- [x] Tests cover known/unknown branches, separate branch context, application adapter injection, and branch selection UI behavior.
- [ ] Responsive browser review remains pending; existing browser automation is unavailable in this environment.

## Catalogue architecture proposal and branch-picker E2E verification

- [x] Current storefront, data-access boundary, fixtures, component tests, and relevant docs were reviewed before proposal work.
- [x] A reviewable proposal describes shared product identity versus branch listing, proposed domain/data contracts, management screens, workflows, media provenance, image review/replacement, authorization, audit, compliance safeguards and risks.
- [x] Open decisions distinguish implementation blockers, configurable-default proposals, provisional choices, and client-supplied information.
- [x] A deterministic Playwright journey asserts branch value, selected-branch status, branch catalogue heading and empty state on desktop and mobile.
- [x] The prior non-deterministic browser check was traced to a stale reused Next dev server after a production build changed the shared `.next` output; E2E now starts on an isolated local port by default.
- [x] `PLAYWRIGHT_USE_SYSTEM_CHROME=1 npm run test:e2e` — passed: desktop Chrome and mobile Chrome (2 tests total). The E2E server uses port 3100 and a separate `.next-e2e` output directory; no browser download or external service was used.

## Mission 05 application shell and management workspaces

- [x] Customer, branch-management, and head-office workspaces have separate, responsive route entry points and consistent navigation.
- [x] Branch preview context is visibly identified as non-authenticated and non-authorizing; account dialog does not imply an account session.
- [x] Branch and head-office interface routes cover the approved shell areas, with empty states for absent fixture data and no fabricated business records.
- [x] No persistent operational writes, commercial transactions, regulated product publication, or real authorization were added; commercial gates remain disabled.
- [x] Playwright coverage exercises branch selection, transitions across branch/head-office routes, account dialog semantics, and 320 CSS pixel overflow.
- [x] `npm run typecheck` — passed (exit 0).
- [x] `npm run lint` — passed (exit 0).
- [x] `npm run test` — passed: 5 files, 13 tests.
- [x] `$env:NEXT_DIST_DIR='.next-build'; npm run build` — passed; isolated output directory preserved the active preview build.
- [ ] Playwright Mission 05 end-to-end run — not verified: the runner started its local server but produced no test result/progress and was manually stopped after the session remained unresponsive. The deterministic test cases are present; do not treat them as passing until rerun successfully.
- [ ] Visual browser review — not completed because the Playwright runner did not reach/report a test. The 320 CSS pixel test checks horizontal overflow when it can run; no claim of visual inspection is made.

## Mission 06 local organisation and branch management

- [x] Node.js built-in SQLite adapter persists local organisation, branch, weekly-hours, status, and audit data behind management domain contracts.
- [x] Versioned migration applies automatically; `npm run db:seed` is repeatable and does not overwrite edited records; `.local/` is ignored by Git.
- [x] Head office can view/edit organisation details and view/search all four generic development branches.
- [x] Branch name, address, contact fields, optional operating hours, and administrative status can be edited, saved, or cancelled; errors include server-side validation feedback.
- [x] Changes survive database close/reopen and create append-only local audit events.
- [x] The storefront receives only active branch IDs/display names; private address/contact/hours stay out of public data.
- [x] Administrative branch status does not alter regulated feature gates; no commerce, payment, fulfilment, or regulated product publication was added.
- [x] `npm run typecheck` — passed (exit 0).
- [x] `npm run lint` — passed (exit 0).
- [x] `npm run test` — passed: 7 files, 19 tests; the SQLite persistence integration test also passed independently (1 file, 3 tests) after narrowing the default local DB path.
- [x] `$env:NEXT_DIST_DIR='.next-build'; npm run build` — passed; 23 static/partial pages and dynamic routes generated. Final run had no build warnings.
- [x] `PLAYWRIGHT_CHROME_EXECUTABLE_PATH='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'; PLAYWRIGHT_PORT=3116; npm run test:e2e` — passed: 9 tests on installed system Chrome. Playwright server/test timeouts are bounded; the suite runs against an isolated `.next-e2e` build and database.
- [x] Browser review at 390 × 844, 768 × 1024, and 1440 × 1000 — reviewed `test-results/mission06-mobile.png`, `mission06-tablet.png`, and `mission06-desktop.png`; the 320 CSS-pixel navigation/overflow check also passed. Mobile workspace navigation remains scrollable, and fixed bottom navigation has reserved content space.
- [x] `git diff --check` — passed (exit 0).
- [ ] Production authentication/authorization and non-development API behavior — not implemented. Mission 08 adds local development authentication/authorization only; development mutation APIs are restricted to `NODE_ENV=development` and are not production-ready.

## Mission 05B UI/UX redesign

- [x] The customer, branch and head-office surfaces use a shared provisional design system and distinct navigation/layout patterns; existing local data access, branch selection, account explanation, editing and fail-closed capability gates are preserved.
- [x] The customer introduction no longer leads with technical project copy; branch context opens an accessible native selection sheet, mobile shortcuts are customer-specific, and management access is grouped in a discreet development-only switcher.
- [x] Branch operations use a responsive section drawer on mobile and a desktop sidebar; head office has a visually distinct dark organisation sidebar and structured console content.
- [x] Branch directory rows become readable record cards on mobile/tablet and remain a searchable structured table on desktop. Empty operational workspaces continue to explain that no real records are present.
- [x] `npm run typecheck`, `npm run lint`, and `npm run test` — passed (final results follow the complete browser run).
- [x] Playwright responsive sweep covers all three workspaces at 360, 390, 430, 768, 1024, 1440 and 1920 CSS pixels; mobile module navigation has keyboard, Escape and pointer-close coverage.
- [x] Browser captures: `test-results/redesign-customer-390.png`, `redesign-customer-1440.png`, `redesign-branch-390.png`, `redesign-branch-1440.png`, `redesign-head-office-390.png`, and `redesign-head-office-1440.png`.
- [x] `PLAYWRIGHT_CHROME_EXECUTABLE_PATH='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'; PLAYWRIGHT_PORT=3128; npm run test:e2e` — passed: 11 tests across desktop Chrome and mobile Chrome, including branch selection, management persistence/validation, responsive coverage, workspace navigation and account-shell explanation.
- [x] Visual browser review at 390 × 844 and 1440 × 1000 — reviewed all six captures listed above. The responsive sweep also passed at 360, 390, 430, 768, 1024, 1440 and 1920 CSS pixels for all three workspaces.
- [ ] Automated contrast audit, 200% zoom pass and RTL review were not included; these remain unverified.
- [ ] Next.js development emits a non-failing LCP hint for the reused illustrative image path; production build and browser tests pass. Revisit image loading strategy when approved storefront imagery is supplied.

## Mission 06A validation hardening

- [x] Organization and branch mutation payloads require an object with only documented fields; each expected field must be present.
- [x] Optional text values preserve the existing empty-string behavior; missing values, null, numbers, booleans, arrays, objects, and unexpected fields are rejected rather than coerced.
- [x] Branch status and each operating-hours entry have explicit presence, null, primitive-type, shape, and semantic validation.
- [x] API regression coverage verifies invalid organization and branch requests return HTTP 400 and leave the original records and audit event list unchanged.
- [x] `npm run typecheck` — passed.
- [x] `npm run lint` — passed.
- [x] `npm run test` — passed: 24 tests across 7 files.
- [x] `npx vitest run src/data/sqlite/sqlite-management-data-source.test.ts` — passed: 3 SQLite migration/persistence/audit integration tests.
- [x] `PLAYWRIGHT_CHROME_EXECUTABLE_PATH='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'; PLAYWRIGHT_PORT=3136; npm run test:e2e` — passed: 11 tests across desktop and mobile Chrome. Includes malformed payload rejection and unchanged records/audit history.
- [x] `$env:NEXT_DIST_DIR='.next-build-m06a-retry'; npm run build` — passed; 23 routes generated. Earlier sandboxed attempts returned `EPERM` while creating prerender output directories; the same build passed when rerun outside the restricted filesystem sandbox.
- [x] Hydration warning investigation: a prior run reported an extra `caret-color: transparent` inline style absent from server output; source search found no matching implementation and the Mission 06A browser run did not reproduce it. Cause remains unconfirmed and is tracked as HYD-01 in `docs/ENGINEERING_BACKLOG.md`; no speculative application change was made.

## Mission 07 internal content and media

- [x] Internal drafts support create, edit, category assignment, tags, organization/branch association, search, filters, archive/restore, and revision history using the existing SQLite boundary.
- [x] Local image workflow validates actual supported signatures and dimensions, stores bytes privately outside Git, persists metadata and audit/revision history, and supports search/filter, source/rights/provenance metadata, archive/restore, internal review, and source/derivative comparison.
- [x] Branch workspace filters content and media to the selected development branch; head-office workspace can review all scopes and filter branches. Mission 08 adds development-only server-side identity and authorization for protected requests; neither this nor the local UI scope is production authorization.
- [x] Storefront routes do not query or expose internal records. Development file delivery uses a private, no-store route. No upload is commercially published.
- [x] Review state is internal only; no AI service, public publication, catalogue, purchase, payment or fulfilment action was added.
- [x] `npm run typecheck` — passed (exit 0).
- [x] `npm run lint` — passed (exit 0; no warnings in final run).
- [x] `npm run test -- --reporter=dot` — passed: 10 test files, 42 tests, including SQLite migration/content/media and local file storage coverage.
- [x] Playwright using installed Chrome and isolated local development server — passed: 13 tests across desktop and mobile projects; covers internal draft, local image upload, malformed image rejection without persistence, internal review, archive/restore, original/derivative comparison, existing branch/organization workflows and responsive navigation.
- [x] Responsive browser captures reviewed at mobile (390 px), tablet (768 px), and desktop (1440 px). Captures: `test-results/mission-07-content-mobile.png`, `mission-07-content-desktop-chromium.png`, `mission-07-media-tablet.png`, `mission-07-media-desktop-chromium.png`, `mission-07-visual-studio-mobile.png`. Mobile Visual Studio overflow assertion passed.
- [x] `$env:NEXT_DIST_DIR='.next-build-m07'; npm run build` — passed (exit 0); 29 App Router routes were generated. Final build emitted no Next image-tracing warning.
- [x] `git diff --check` — passed (exit 0); this local workspace currently reports its existing project tree as untracked, so Git's tracked diff is empty and does not inspect those untracked contents.
- [ ] The full browser suite emitted the existing browser hydration warning for an injected `caret-color: transparent` style on the branch-directory search input, absent from the server markup. It was not introduced by this module and remains open as HYD-01 in `docs/ENGINEERING_BACKLOG.md`.

## Mission 08 local staff identity and access controls

- Added forward-only SQLite migrations 003–004 for staff, local identities, role and permission definitions, role assignments, branch memberships, sessions, and append-only access audit events. Local records are synthetic development data only.

| # | Mission 08 security acceptance | Result | Evidence |
|---|---|---|---|
| 1 | Authorized development staff can sign in | PASS | Playwright bootstrap/sign-in and branch-manager sign-in; branch-only identity lands in its assigned branch. |
| 2 | Invalid credentials are rejected | PASS | Local authentication unit test. |
| 3 | Signing out invalidates the session | PASS | Local authentication unit test. |
| 4 | Disabled accounts cannot authenticate | PASS | Account-disable API test checks database state, authentication rejection, and revocation of two live sessions. |
| 5 | Unauthenticated requests cannot access protected records | PASS | Browser test verifies sign-in redirect and 401 responses for organization/media APIs. |
| 6 | Branch staff cannot access another branch without permission | PASS | Branch manager authorization tests deny branch 02 when assigned only to branch 01. |
| 7 | Head-office access requires an explicit grant | PASS | Role-scope checks and authorized head-office branch-detail navigation/browser management workflow. |
| 8 | Read-only users cannot perform mutations | PASS | Auditor mutation authorization test returns 403. |
| 9 | Users cannot assign themselves privileged roles | PASS | Role service test rejects branch-manager assignment to a privileged head-office role. |
| 10 | Internal media bytes require appropriate access | PASS | Anonymous direct request to the media file endpoint returns 401; authorized media workflows pass. |
| 11 | Direct API requests enforce the same permissions as the UI | PASS | Anonymous management/media requests return 401; branch-scope and mutation API tests verify server enforcement. |
| 12 | Malformed requests are rejected without record or audit mutation | PASS | Malformed staff route test returns 400 and compares unchanged record/audit count; existing organization/branch API negative browser test also passes. |
| 13 | Role and membership changes generate audit events | PASS | Unit test asserts `staff.branches_updated` and `access.roles_updated`; SQLite reopen test confirms audit persistence. |
| 14 | Existing records persist after application restart | PASS | SQLite integration test closes/reopens the database and verifies staff, membership, role, and audit records. |
| 15 | Existing content and media workflows still work for authorized identities | PASS | Full browser suite covers internal drafts, media upload/review/archive/restore, and Visual Studio comparison. |
| 16 | Development endpoints are unavailable outside development mode | PASS | Production-mode route-guard unit test returns 404. |
| 17 | Regulated commercial gates remain disabled | PASS | Compliance unit test verifies every regulated gate is disabled; no commercial endpoints were added. |

**Latest verification (27 November 2026):** `npm run typecheck` passed; `npm run lint` passed with no output; `npm run test -- --reporter=dot` passed (12 files, 50 tests); `$env:NEXT_DIST_DIR='.next-build-m08-final'; npm run build` passed and generated 38 App Router routes. The complete Playwright run passed 18/18 across desktop and mobile Chrome on isolated local port 3147 with isolated SQLite fixtures, a 60-second per-test cap, a six-minute global cap, 45-second server startup cap, and 10-second browser launch cap. The focused Mission 08 desktop run passed 3/3 at port 3145 (setup plus two staff security workflows). The first full run exposed a cold Next.js development-route compilation timeout at the default 5-second UI assertion; the test now awaits and asserts HTTP 200 from both branch-membership and role-assignment endpoints before checking the saved state. This changes synchronization evidence, not the security conditions. The final full run passed.

**Screenshots reviewed:** `test-results/mission08-staff-desktop-desktop-chromium.png`, `test-results/mission08-role-matrix-desktop-chromium.png`, `test-results/mission08-staff-mobile.png`, `test-results/mission08-staff-desktop-mobile-chromium.png`, and `test-results/mission08-role-matrix-mobile-chromium.png`. These are ignored local test artifacts, not source-controlled product content. They show a two-branch assignment and branch-manager role on desktop, and the narrow mobile directory without horizontal overflow. Full-page screenshots retain fixed workspace navigation overlays and should not be interpreted as viewport screenshots; detailed accessibility, focus, 200% zoom, contrast, and RTL audit remain open per `docs/ENGINEERING_BACKLOG.md`.

**Local preview verification:** A prior stale Nguni_Kush Next.js process on ports 3000/3100 caused browser timeouts/internal Turbopack errors. The stale project processes were identified by their workspace paths and replaced without deleting generated data. The current local preview is responding at `http://127.0.0.1:3000`; `GET /api/dev/auth/status` returned HTTP 200 with `available: true` and `bootstrapRequired: true`. It uses an isolated ignored `.next-dev-preview` output directory. This is local-only and is not a production service.

**Remaining production blockers (not Mission 08 implementation failures):** production authentication/identity provider, MFA/recovery, client-approved roles and grants, employee privacy, access governance, audit retention, production database RLS, and operational session controls remain undecided/unimplemented. The known browser-injected caret-color hydration warning (HYD-01), illustrative-image LCP hint (PERF-01), and framework development indicator polish (UX-02) remain in `docs/ENGINEERING_BACKLOG.md`.

## Mission 11 — Internal product information management

| # | Acceptance criterion | Evidence expected |
|---|---|---|
| 1 | Authorized head-office users create, edit, search, filter, sort, inspect, duplicate, archive, and restore unpublished internal records | Product-information API and browser workflow tests |
| 2 | Categories and typed attributes are configurable; invalid attribute values and circular category relationships are rejected | Validation and SQLite tests |
| 3 | Existing approved internal media can be associated, reordered, selected as primary, removed without deleting source files, and reviewed with provenance | Protected media and product-information tests |
| 4 | Assigned information reviewers can request changes, accept internally, or reject; unauthorized self-approval and invalid transitions are denied | API workflow and authorization tests |
| 5 | Branch users see only associated internal references in their authorized branch; associations imply no stock or availability | API isolation and browser tests |
| 6 | Product-information reports reflect persisted data and respect module permissions and branch scope | SQLite/reporting API tests |
| 7 | Storefront routes do not expose internal records, development APIs are unavailable in production, and commercial gates remain disabled | Route/security and compliance tests |
| 8 | Existing workflows, migration history, and approved responsive design remain intact | Full regression suite and browser review |

Mission 11's final evidence and PASS/FAIL results are appended after verification. Screenshots and test databases are ignored local artifacts under `test-results/` and `.local/`; they are not production data.

### Mission 11 verification record (29 November 2026)

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Authorized head-office users create, edit, search, filter, sort, inspect, duplicate, archive, and restore internal records | PASS | SQLite adapter search/filter/sort tests; API create/update/review/archive coverage; Playwright create/detail flow |
| 2 | Categories and typed attributes are configurable; invalid values and circular category relationships are rejected | PASS | Domain validation and SQLite tests cover category hierarchy, cycle rejection, required attributes, controlled options, and stored typed values |
| 3 | Existing approved internal media can be associated, reordered, selected primary, removed without deleting source files, and reviewed with provenance | PASS | Focused desktop/mobile Playwright uploads synthetic local media, internally accepts it, associates/selects/removes it, and confirms source media metadata remains; adapter enforces accepted organisation-media references |
| 4 | Assigned information reviewers can request changes, accept internally, or reject; self-approval and invalid transitions are denied | PASS | SQLite workflow and authenticated API tests enforce assigned reviewer, separation of duties, notes, and transitions |
| 5 | Branch users see only explicitly associated internal records in authorized scope; association is not stock/availability | PASS | API branch-scope tests deny unassigned branch; Playwright confirms associated record appears for the authorized development branch with internal-only wording; archived records are excluded |
| 6 | Product-information reports reflect persisted records and respect permissions/branch associations | PASS | API integration checks report row plus head-office accepted metric and branch-associated metric; report access remains permission checked |
| 7 | Storefront routes do not expose internal records; development APIs are unavailable in production; regulated gates remain disabled | PASS | Playwright verifies synthetic internal record is absent from storefront; API production-mode guard and full compliance test suite pass |
| 8 | Existing workflows, migration history, and approved responsive design remain intact | PASS | Full browser regression 24/24; 390 px mobile and desktop Mission 11 captures reviewed; no horizontal overflow; production build compiled and prerendered successfully |

**Final checks:** `npm run typecheck` passed; `npm run lint` passed without warnings; full `npm test -- --reporter=dot` passed (22 files, 110 tests); focused Mission 11 Playwright passed 3/3 and the full desktop/mobile Playwright suite passed 24/24 with system Chrome on an isolated local server; `$env:NEXT_DIST_DIR='.next-build-m11'; npm run build` passed. `git diff --check` passed. Browser runs still report the existing injected `caret-color: transparent` hydration warning (HYD-01) and the known illustrative storefront LCP hint (PERF-01); neither caused test failures.

**Reviewed local captures:** `test-results/mission11-pim-empty-desktop-chromium-1.png`, `mission11-pim-classification-desktop-chromium-1.png`, `mission11-pim-editor-desktop-chromium-1.png`, `mission11-pim-detail-desktop-chromium-1.png`, `mission11-pim-media-association-desktop-chromium-1.png`, `mission11-pim-review-desktop-chromium-1.png`, plus corresponding `*-mobile-chromium-2.png` captures and `mission11-pim-branch-reference-desktop.png` / `mission11-pim-branch-reference-mobile.png`. These are ignored local artifacts. The mobile media, detail, and review captures were visually checked; the development framework issue indicator remains visible and is tracked as UX-02.

No production authentication, PostgreSQL/RLS, legal permission, product catalogue, pricing, public imagery, or commercial workflow is approved or implemented by this mission.
