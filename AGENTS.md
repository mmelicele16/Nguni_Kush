# Nguni_Kush engineering constitution

This file governs all work in this repository. Read it before changing code. Product requirements and client decisions in `docs/` are authoritative; where they conflict with this constitution, record the conflict and ask for a decision rather than silently inventing policy.

## Product context and architecture

- Nguni_Kush is planned as one modular monolith serving four independently operated branches and a central head office.
- Local development is the active environment. The approved application foundation is a Next.js App Router modular monolith using React and TypeScript.
- Business modules depend on domain types and data-access interfaces, never on a specific database SDK, SQL dialect, or provider.
- Use clearly labeled temporary development fixtures or an approved local adapter for development. Never present fixture data as real or production-ready.
- PostgreSQL and Supabase are deferred, optional future backend choices. They are not prerequisites for local development; no container runtime, hosted database, or external service is required.
- Git is initialized locally on `main`; the project owner has configured the `origin` GitHub remote. No production credentials or services are configured.
- Vitest is the unit/component test runner; Playwright is for end-to-end workflows.
- Planned areas are listed in `docs/PRODUCT_DEFINITION.md`. A plan or placeholder is not an implemented feature or a confirmed business rule.
- No branch names, addresses, products, prices, currency, tax treatment, operating hours, permissions, or commercial policy may be fabricated.
- Cannabis-related commercial functions must remain disabled until applicable permissions and legal requirements are verified and the client explicitly approves enabling each relevant gate. The platform must not claim legal approval.

## Project conventions

- Use TypeScript for application code. Prefer explicit domain types, small modules, and named exports where they improve clarity.
- Keep route components in `src/app`; put reusable UI in `src/components`; group business logic by bounded area under `src/features`; put shared server-only integrations in `src/server` and `src/lib`.
- Keep business rules out of presentation components. Validate untrusted inputs at system boundaries and return safe, actionable errors without leaking secrets or internal data.
- Treat every request payload as `unknown` until strict server-side validation succeeds. Validate object shape, allowed fields, field presence, nullability, primitive type, and semantic constraints before any mutation. Never coerce `null`, objects, arrays, numbers, or booleans into strings or empty values. If an optional text value may be unset, require the contract's explicit empty-string representation unless the domain contract expressly defines another representation. Reject malformed and unexpected fields with HTTP 400 validation responses, and verify rejected mutations leave both records and audit history unchanged.
- Use semantic HTML, accessible names, visible keyboard focus, logical CSS properties, responsive layouts, and the approved provisional design system documented in `docs/DESIGN_SYSTEM.md` and implemented in `src/app/design-system.css` (with base styles in `src/app/globals.css`).
- Do not introduce dependencies for a small problem without documenting the reason. Pin versions through the lockfile and review dependency changes.
- Keep secrets out of source control, logs, screenshots, fixtures, and documentation. `.env*` files with local values are private; commit only a placeholder example if needed.
- No production credentials or production data belong in local development.

## Security and authorization

- Deny access by default. Authentication establishes identity; authorization must separately establish an action and data scope.
- Staff and access-management functionality must use the centralized local identity and permission services. Treat development authentication as local-only and replaceable, never as production identity or a basis for legal/compliance claims.
- Store password verifiers using an established one-way password hashing algorithm with per-account salts; never persist or audit plaintext passwords, bearer tokens, CSRF secrets, or recovery secrets. Use expiring, revocable sessions, secure cookie flags appropriate to local transport, CSRF protection, and bounded login throttling.
- Every protected management API, including content/media metadata and media-byte retrieval, must verify identity, permission, and the existing and proposed branch scope on the server. UI visibility and the development workspace switcher are never authorization controls.
- Keep role definitions, permission grants, account state, and branch membership as separate concepts. Reject self-elevation and unauthorized assignment of privileged roles. Head-office scope must come only from an explicit, auditable grant.
- Keep local identity and mutation endpoints unavailable outside development mode. Do not weaken these guards to make a browser test pass.
- Enforce authorization in server-side application logic and data-access boundaries. Hiding a button, route, or row in the UI is never an authorization control. If a database with row-level security is selected later, enforce the same scopes there as defense in depth.
- If Supabase is selected in a future stage, never expose its secret/service-role credentials to browsers, client bundles, logs, or user-visible errors. Use user-scoped sessions for ordinary operations.
- Validate branch membership and role on every request that reads or mutates branch-owned data. Do not trust a branch ID supplied by a browser without checking membership.
- Use least privilege for database grants, policies, storage buckets, and any future service integrations. Review views, functions, exports, and background jobs for RLS bypass paths.
- Preserve security-relevant data integrity with database constraints and transactions, not only application checks.
- Do not connect to hosted Supabase, GitHub, analytics, payment processors, or production hosting unless the user explicitly authorizes that connection.

## Branch isolation and head-office access

- Branch-owned records must carry a non-null `branch_id` (or an explicitly documented parent relation that unambiguously scopes them).
- A user may access only branches explicitly assigned to that user, unless a documented head-office permission grants cross-branch scope.
- Head-office access is an explicit permission with auditable grants. It is not a hidden superuser shortcut and must not be assumed for all staff.
- Enforce read and write scope in server-side application logic and the active data adapter. Inserts and updates must validate the requested branch. If PostgreSQL/RLS is adopted later, mirror those checks in policies and test both old and proposed row scope.
- Cross-branch reporting must use an explicitly authorized path and must not make raw branch data public to branch users.
- Test negative cases: a user from one branch must not read, create, edit, delete, export, or infer another branch's protected records.

## Database and migration discipline

- Local persistence for the implemented organisation/branch profile slice uses SQLite through the libSQL client (`@libsql/client`; ADR-020), which also opens a hosted libSQL/Turso database for the client demo. Keep SQLite/libSQL-specific code in `src/data/sqlite/` behind domain-owned data-access interfaces. PostgreSQL/Supabase remain optional future choices, not local prerequisites.
- Temporary development fixtures must be deterministic, clearly named as fixtures, and visibly identified anywhere they are presented. Never create fabricated production data or use real customer data in local fixtures.
- Version all local SQLite schema changes as reviewable, repeatable migrations. Never make undocumented manual schema changes or rewrite an applied migration; add a forward migration.
- If PostgreSQL/Supabase is selected later, define constraints, grants, RLS policies, indexes, generated types, and database tests in that backend adapter and its migrations. They must preserve the same domain contracts and branch/head-office scopes.

## Inventory and financial transaction integrity

- Inventory changes are represented by attributable stock movements; do not silently overwrite quantity history.
- Stock updates that depend on prior state must be atomic and concurrency-safe. Define reservation, correction, negative-stock, and cancellation rules with the client before implementation.
- Orders, payments, refunds, and reconciliation records require stable identifiers, explicit status transitions, and idempotent handling of retried requests.
- Financial writes must be transactional where multiple records must agree. Never calculate balances from browser-provided values.
- Do not invent currency, rounding, tax, discount, refund, or reconciliation policy. Record unresolved choices and block affected workflows until decided.
- Audit sensitive adjustments with actor, timestamp, action, target, and an appropriate reason; do not log payment secrets or unnecessary personal data.

## Audit trails

- Record security-sensitive administrative actions and material changes to inventory, orders, payments, permissions, and compliance gates.
- Audit records should be append-only to ordinary application roles, attributable, time-stamped, and scoped for authorized review.
- Define retention, access, export, and deletion behavior with the client and applicable legal requirements before collecting real data.
- Avoid recording credentials, full payment card data, or unnecessary sensitive personal information.

## Compliance safeguards

- Commercial cannabis-related flows (catalogue purchase, checkout, order acceptance, inventory movement, payment capture, fulfilment, and commercial promotions) remain off by default.
- Each regulated workflow must have an explicit feature gate. No environment variable or UI toggle may enable it merely because a developer wants to test a happy path.
- Before enabling a gate, document which business entity and locations are covered, what evidence was verified, who approved the change, and the applicable review date. The client must supply/confirm these details; engineers must not infer legal sufficiency.
- Keep informational mockups clearly marked as local-only and non-operational. Never label the platform, a branch, or a workflow “licensed,” “compliant,” or “approved” without client-verified evidence and suitable review.
- Recheck gate state in the server-side action and database policy path. A disabled state must fail closed.

## Testing and acceptance

- Add or update tests with behavior changes. Use Vitest for domain/unit and component coverage; use Playwright for end-to-end user journeys and responsive critical paths.
- Test authorization boundaries and failure paths, not only successful workflows. For data isolation, include a branch A versus branch B negative test and a separately authorized head-office case.
- Database migrations that affect exposed data need database-level tests for RLS and grants if a database backend is introduced.
- A change is ready only when its stated acceptance criteria pass, relevant checks pass, and docs are updated. Record checks that could not run and why; never claim unrun checks passed.
- Do not add tests solely to create noise; keep each test tied to a requirement or regression risk.
- Do not claim a placeholder, mock, local-only integration, or unverified compliance gate is production-ready.

## UI/UX quality

- Mission 05B established the approved provisional Nguni_Kush design foundation. Do not redesign the application or replace its visual direction without a direct client request.
- Every future module must follow `docs/DESIGN_SYSTEM.md` and reuse the existing tokens, layout patterns, and shared components where appropriate. Keep the customer storefront, branch workspace, and head-office console distinct while visually coherent.
- Preserve app-style customer and mobile workspace navigation, and professional desktop management consoles. Keep typography, spacing, colours, forms, cards, tables, drawers, and dialogs consistent with the shared system.
- Prioritise functional workflows and clear information hierarchy. Avoid oversized mobile hero sections, fabricated metrics, decorative content without purpose, and unnecessary explanatory copy.
- Implement appropriate loading, empty, error, success, disabled, and permission-denied states. Make the next action clear when a state prevents progress.
- Use semantic HTML, accessible names, visible keyboard focus, logical reading/focus order, responsive and zoom-tolerant layouts, non-colour status cues, reduced-motion support, and practical touch targets.
- Verify each significant screen at relevant narrow and wide viewports; add deterministic responsive checks and capture screenshots for significant new screens. Record checks not performed.
- The visual direction is approved as provisional; this does not approve a final logo or brand identity, nor verify product photography, catalogue content, brand claims, or legal copy.
- Track remaining accessibility review, illustrative image performance, and development-only indicator polish in `docs/ENGINEERING_BACKLOG.md`.

## Git discipline

- Keep commits focused and descriptive. Do not amend, reset, rebase, force-push, or discard user changes without explicit direction.
- Inspect `git status` before and after work. Do not commit secrets, local databases, build output, or dependency folders.
- Prefer small reviewable changes. Preserve unrelated user files and explain material changes.
- Follow [`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md) for the routine local-to-GitHub synchronization flow. The project owner has authorized routine synchronization of completed, reviewed work; do not ask again for that standing authorization.
- Push completed work to a review branch and merge it to `main` only after relevant checks pass and the change is reviewed. If credentials, branch protection, conflicts, failed checks, or repository state prevent this, report the precise blocker and leave the work safely local or pushed for review; never bypass a protection or force-push.
- Never push secrets, local databases, uploaded media, compliance evidence, generated output, dependencies, or test artifacts. Inspect staged inventory and run `git diff --cached --check` before committing.
- GitHub synchronization does not authorize deployment, production configuration, or connecting other external services.

## Documentation

- Keep product definition, architecture, database design, acceptance criteria, decision log, and open client decisions current under `docs/`.
- Distinguish confirmed requirements, recommendations/assumptions, and open questions. Cite the source of new confirmed requirements (client decision, approved brief, or issue).
- Document security, data ownership, state transitions, migration behavior, operational setup, and limitations alongside relevant changes.
- Add or update an engineering decision record when a change affects stack, trust boundaries, data model, deployment, or irreversible product behavior.

## Multiple coding agents

- Do not spawn or delegate to other coding agents unless the user explicitly asks for agents or parallel work.
- When delegation is authorized, assign bounded files/tasks, tell each agent to read this constitution, avoid overlapping edits, and review all changes before integration.
- The primary agent remains responsible for requirements, security review, tests, integration, and the final report.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
