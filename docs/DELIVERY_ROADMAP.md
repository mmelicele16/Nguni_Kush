# Nguni_Kush delivery roadmap

This roadmap turns the owner-provided product definition and design references into ordered implementation slices. It is a development plan, not a production-readiness statement. The source of business facts remains the client; engineers must not invent branch identities, products, permissions, prices, legal permissions, or operational policy.

## Delivery rule

Complete one bounded change at a time. For each change, run its relevant verification, inspect the complete staged inventory, scan locally for secrets, run `git diff --cached --check`, push a task branch, open a pull request to `main`, and merge after the checks pass. Preserve unrelated work and never bundle pending changes just because they share the working tree. Continue to keep databases, uploads, evidence, credentials, environment files, generated output, dependencies, and test artifacts out of Git. This follows [the repository Git workflow](GIT_WORKFLOW.md).

## Current checkpoint

- This roadmap checkpoint follows PR #32 (`aea63c2`) on 7 December 2026; local `main` is synchronized with `origin/main` and the working tree is clean. PR #31 restores focus to the destination heading after client navigation. PR #32 re-reads the validated saved branch at customer navigation time so a stale server-rendered link cannot drop branch context.
- Local startup is `npm run dev`; the verified preview is `http://localhost:3000/`. The previously running Next.js process was restarted after System Chrome observed a transient homepage image-markup hydration warning and HMR socket errors on the numeric `127.0.0.1` host. On the fresh process at the normal `localhost` host, System Chrome reported no hydration/HMR errors; server and hydrated carousel markup both retained `loading="lazy"`.
- A fresh seven-second idle check on six public routes (Home, Branches, About, Contact, FAQ, and Merchandise) found no document reload, unexpected navigation, scroll drift, or horizontal overflow. Earlier isolated diagnostics also sampled authenticated routes, but this fresh check does not establish that every route is idle-stable.
- System Chrome viewport review of the live customer preview at 1440×900 and 390×844 found no horizontal overflow and no visible Next.js development route indicator. The local-development disclosure remains visible. Screenshots are saved under ignored `.local/verification/live-preview-desktop-fresh-2026-12-07.png` and `.local/verification/live-preview-mobile-fresh-2026-12-07.png`.
- The E2E launcher isolates SQLite and media data per run, with `PLAYWRIGHT_DATABASE_PATH` and `PLAYWRIGHT_MEDIA_DIRECTORY` as intentional test-only overrides.
- At the prior full-regression checkpoint, the complete System Chrome Playwright suite passed 51/51 with one worker and a 20-minute global timeout (15.5 minutes). After the subsequent route-focus change, two full System Chrome runs each reported 51/52 with a different intermittent failure; the isolated affected journeys passed on clean test databases. Do not describe the latest full suite as green until it passes in one run. The Vitest suite passed 36 files/151 tests; TypeScript and lint passed for PR #32. Its focused branch-context System Chrome run passed 2/2, including a forced stale-href regression. The isolated optimized build previously generated all 81 routes. Browser automation uses installed system Chrome because Playwright-managed Chromium is not installed.
- Focused System Chrome workspace-drawer journey passed for Branch → Media and Head Office → Hero carousel. The customer keyboard/reflow check passed, and all three workspace surfaces passed the responsive layout check at 360, 390, 430, 768, 1024, 1440, and 1920 CSS pixels. Destination-heading focus now has deterministic coverage. The branch-context stale-link regression now passes 2/2; the complete suite has not been repeated after that fix.
- Criterion 17 (native Chrome 200% zoom) remains NOT VERIFIED. The caret-style hydration warning recurred in screenshot-bearing browser runs; Playwright's temporary caret-hiding style is a plausible source, but its cause is not confirmed. Local production-mode LCP was measured at mobile and desktop sizes; real-user/field performance, review with approved product photography, and remaining workspace accessibility reviews are open in `ENGINEERING_BACKLOG.md`.
- Roadmap phase 8 remains a client-input and activation dependency. Real branch identity, catalogue, prices, legal permissions, privacy/age rules, operational policies and commercial integrations must come from the client and are not inferred from local synthetic data.

## Ordered work

### 1. Stabilize local development and browser verification

**Outcome:** one unambiguous, dependable local preview address and repeatable browser tests that terminate with actionable results.

**Work:** identify why the prior browser showed jumping; compare document navigation, scroll position, runtime logs, and route behavior across customer, branch, head-office, and administration screens. Resolve port and Next.js build-directory conflicts. Keep interactive preview and Playwright server data/build directories isolated. Add a deterministic idle-navigation regression only after the failure mechanism is known.

**Status:** E2E data isolation, representative public/authenticated navigation and idle-stability checks, and the complete Playwright suite are verified. Broad idle observation across every route remains unverified.

### 2. Reconcile and synchronize existing local implementation

**Outcome:** the current application source has a trustworthy, reviewable Git history.

**Work:** inventory the pending Mission 13B.2–13B.5 and visual-foundation changes; verify feature ownership and docs; separate work into dependency-ordered PRs; run tests on each resulting change; exclude local data and artifacts; push and merge each passing PR before moving to the next slice.

**Done when:** `main` contains only reviewed source and approved public fixtures, the working tree is clean, and each merged PR has real check results. No historical mission or acceptance result is inferred from a dirty working tree.

### 3. Customer marketplace foundation

**Outcome:** customers can understand the four-shop model, choose a branch, and discover only information intentionally approved for public display.

**Work:** finish the branch-first home and customer navigation; show selected branch context consistently; connect search, category filters, item details, imagery, and branch-specific listing visibility. Keep synthetic neutral merchandise clearly marked as demo data. Preserve the approved provisional logo and design tokens; do not restart the visual direction.

**Done when:** branch selection, public information, and catalogue browsing are coherent on phone and desktop; branch A cannot see branch B's unpublished listing; empty/error/loading states and keyboard navigation work; commercial actions remain unavailable.

### 4. Branch operating workspaces

**Outcome:** each branch can perform its authorized work in its own scope.

**Work:** complete branch identity/settings, staff and memberships, internal records, media, product listing operations, and inventory workflows. Enforce branch membership server-side on every read and mutation. Keep stock movement attributable and atomic. Show branch-local activity without exposing other branches' protected records.

**Done when:** branch A negative tests cannot read or mutate branch B records; authorized branch staff can complete approved local tasks; inventory and audit history remain consistent after restart; unapproved operational policies remain disabled or explicitly configurable.

### 5. Head-office command centre

**Outcome:** explicitly authorized head-office staff can oversee all four branches without granting that scope implicitly to branch staff.

**Work:** connect the branch directory and details, organization settings, staff/permission administration, internal product approvals, governance, carousel/merchandising, audit, and reports. Consolidated views must query persisted data and identify their scope; do not fabricate performance metrics.

**Done when:** head-office cross-branch access is explicitly granted and audited; branch users cannot infer consolidated records; approval workflows preserve separation of duties; reports are traceable to persisted records and documented definitions.

### 6. Product information and image workflow

**Outcome:** staff can prepare and review product content and imagery without confusing original photographs, edited derivatives, or AI illustration.

**Work:** connect internal product information to protected media and Visual Studio; preserve original files; record provenance, derivatives, revisions, review, approval, replacement, archive, and restore; distinguish internal acceptance from public approval. AI image generation remains a later, separately approved capability.

**Done when:** original bytes remain intact; derivative and revision history survive restart; unauthorized branch access and revoked permissions are denied; public rendering uses only explicitly approved content; image limits and performance are verified.

### 7. Neutral end-to-end simulation

**Outcome:** the full product discovery and checkout interaction can be exercised without real transactions or regulated products.

**Work:** verify neutral catalogue, basket, server-calculated totals, synthetic bundle rules, simulated outcomes, duplicate request handling, test order history, and management inspection. Keep simulation tables and APIs development-only and separate from business records.

**Done when:** altered prices and invalid quantities are rejected, orders persist and cannot be duplicated by retries, cancellation/failure/success states are clear, production mode cannot expose simulation routes, and all regulated commercial gates remain disabled.

### 8. Client decisions and activation readiness

**Outcome:** the client supplies and approves the business facts and policies needed for real operation.

**Inputs required:** verified legal entities and branch identities; products and content; ownership and usage rights for the logo and images; role and approval matrix; jurisdiction-specific permissions and evidence; age/eligibility and privacy rules; stock units and movement/count policies; order lifecycle and fulfilment; currency, prices, taxes, discounts, and accounting definitions; payment/delivery providers; support, retention, and accessibility requirements.

**Done when:** each applicable capability has documented evidence, scope, named approver, review date, and an explicit client decision. Until then, regulated product publication, purchases, order acceptance, inventory movement, payments, fulfilment, and commercial promotions remain fail-closed.

## Scope distinction

The target is one modular monolith with distinct customer, branch, head-office, and administration experiences. Local SQLite is the current development adapter. This plan does not authorize external infrastructure, Supabase, Docker, hosting, production data, production deployment, or regulated commercial activation.

## Current phase status

| Phase | Current status |
|---|---|
| 1. Local development and browser verification | Core server and browser workflow are established; the latest full System Chrome suite had separate intermittent failures across two runs. Targeted isolated reruns pass. Idle stability is sampled, not exhaustive. |
| 2. Existing implementation and Git history | Reconciled through PR #32; `main` is clean and synchronized at `aea63c2`. |
| 3. Customer marketplace preview | Local preview and neutral catalogue journeys are implemented and covered; no regulated product publication or commercial checkout. |
| 4. Branch workspaces and inventory | Local, synthetic branch-scoped workflows are implemented and tested; not actual business stock or operations. |
| 5. Head-office and administration | Local management, governance, reporting, and access workflows are implemented with explicit local permissions; no production identity. |
| 6. Product information and imagery | Local PIM, protected media and Visual Studio workflows exist; image performance/accessibility review remains open. |
| 7. Neutral end-to-end simulation | Isolated local simulated orders are implemented and covered; no payment provider or fulfilment. |
| 8. Client decisions and activation readiness | Blocked on verified client facts, policy decisions, permissions and approvals; no activation is inferred. |
