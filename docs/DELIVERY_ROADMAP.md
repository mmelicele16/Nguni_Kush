# Nguni_Kush delivery roadmap

This roadmap turns the owner-provided product definition and design references into ordered implementation slices. It is a development plan, not a production-readiness statement. The source of business facts remains the client; engineers must not invent branch identities, products, permissions, prices, legal permissions, or operational policy.

## Delivery rule

Complete one bounded change at a time. For each change, run its relevant verification, inspect the complete staged inventory, scan locally for secrets, run `git diff --cached --check`, push a task branch, open a pull request to `main`, and merge after the checks pass. Preserve unrelated work and never bundle pending changes just because they share the working tree. Continue to keep databases, uploads, evidence, credentials, environment files, generated output, dependencies, and test artifacts out of Git. This follows [the repository Git workflow](GIT_WORKFLOW.md).

## Current checkpoint

- The current customer preview is locally available at `http://localhost:3000/`. The open browser tab had been on `http://127.0.0.1:3213/`, where no server was listening; a Next.js server for this project reported that it was already running on port 3000.
- In the current browser observation, Home, Branches, and Explore stayed on their routes while idle for five seconds, with no browser console errors. The Home information carousel advances by design. This did not reproduce the reported jumping on every page and does not certify stability of authenticated workspaces.
- TypeScript and lint pass. The serial unit suite passed 148 tests with a 15-second test timeout; with the repository's 5-second default, one identity authorization test timed out under this machine's current load and passed when rerun alone with the larger command-line timeout.
- The full Playwright runner was started with a ten-minute global timeout and two-minute per-test timeout on an isolated port, but produced no test output for several minutes and was stopped. Its result is **unverified**, not passed.
- The shared checkout is on `main` at `cdd953f` and contains 275 changed/untracked paths from several earlier missions and the current visual work. These have not been treated as one reviewed release and must not be swept into an unrelated PR. Reconcile them into bounded feature slices before synchronizing those implementation changes.

## Ordered work

### 1. Stabilize local development and browser verification

**Outcome:** one unambiguous, dependable local preview address and repeatable browser tests that terminate with actionable results.

**Work:** identify why the prior browser showed jumping; compare document navigation, scroll position, runtime logs, and route behavior across customer, branch, head-office, and administration screens. Resolve port and Next.js build-directory conflicts. Keep interactive preview and Playwright server data/build directories isolated. Add a deterministic idle-navigation regression only after the failure mechanism is known.

**Done when:** the documented start command opens the documented address; the same process owns that port; idle pages do not reload or move unexpectedly; representative authenticated and public routes pass bounded Chrome checks; a failed startup reports its underlying error.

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
