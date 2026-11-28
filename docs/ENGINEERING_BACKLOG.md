# Engineering backlog

This is the project backlog for engineering quality follow-ups that do not block the approved local development direction. Items below are known and unverified/open; do not describe them as completed. Resolve them in a scoped task and update this record with evidence.

## Open items

### UX-01 — Accessibility review of redesigned workspaces

- **Status:** Open; not yet audited.
- **Scope:** Customer, branch, and head-office surfaces; focus order and return behavior for native dialogs/drawers; keyboard-only completion of navigation and forms; screen-reader labels/announcements; contrast; text resizing and 200% zoom; reduced motion; narrow viewports; and RTL behavior if/when a supported RTL language is selected.
- **Acceptance:** Document the tools and browser/device used; check representative critical paths in each workspace; fix verified defects; add regression tests for behavioral issues; and record any remaining limitation. Do not claim WCAG conformance without a defined audit scope and evidence.

### PERF-01 — Illustrative storefront image loading and LCP hint

- **Status:** Open; Next.js development browser output reports an LCP hint for `/development-fixtures/illustrative-product-02.webp`, a path reused in the storefront.
- **Scope:** Review which image is actually above the fold, its rendered dimensions and responsive behavior, priority/eager loading versus lazy loading for below-fold copies, and delivered file size. Avoid eagerly loading every use of the same asset.
- **Acceptance:** Confirm the rendered LCP element at representative mobile and desktop sizes; set an appropriate loading strategy per use; inspect browser output and production behavior; retain clear illustrative-content labeling. Revisit sizing/compression when approved product photography is supplied.

### UX-02 — Development indicators and screenshot polish

- **Status:** Open; the framework's development indicator and app local-preview affordances remain visible. Mission 08 full-page browser captures also place fixed workspace navigation over the expanded screenshot content, so those images are not equivalent to a normal viewport capture.
- **Scope:** Distinguish Next.js tooling from application UI. Keep any required local-only indicator accurate and discreet; ensure development workspace switching is unmistakably a preview convenience and not sign-in or authorization. Determine whether screenshot/review runs should suppress framework tooling using a supported local-only mechanism.
- **Acceptance:** Review customer, branch, and head-office screenshots at mobile and desktop widths; confirm no indicator obscures app controls or essential content; preserve clear disclosure that data is local development data and workspace switching grants no permissions. Do not remove necessary development disclosure or alter production configuration as part of visual polish.

### HYD-01 — Investigate browser-injected form style hydration warning

- **Status:** Open; reproduced in multiple 27 November 2026 system-Chrome full-suite runs, with no application source cause found and no external/tooling cause confirmed.
- **Evidence:** Mission 06 and multiple 27 November 2026 complete Playwright runs using installed system Chrome reported an extra `style={{caret-color:"transparent"}}` attribute on form controls that was absent from server-rendered markup. A repository search of `src/`, `tests/`, and `public/` found no `caret-color`/`caretColor` rule or inline style. A Mission 06A browser run and Mission 07's focused content/media Playwright runs did not reproduce the warning. The latest full suite reproduced it on branch settings time/hour controls and a prior full suite reproduced it on the head-office branch-search input. No source change was made based on an unverified cause.
- **Next check:** Reproduce with a clean browser profile and compare the DOM before hydration against server HTML; inspect browser startup flags/extensions or other injected scripts if the style recurs. Close only when the source is identified or the warning is shown not to recur in a clean supported test environment.

## Workflow

- New engineering follow-ups should have an identifier, state, scope, and observable acceptance condition.
- When a change resolves an item, link its evidence (tests, screenshots, or documented review) and mark it complete; do not delete the history of a known issue without recording the resolution.
- Product, legal, data, and commercial blockers remain tracked in `docs/OPEN_CLIENT_DECISIONS.md`, not reclassified as engineering defaults here.
