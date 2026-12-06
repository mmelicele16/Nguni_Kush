# Engineering backlog

This is the project backlog for engineering quality follow-ups that do not block the approved local development direction. Items in Open are known and unverified; do not describe them as completed. Resolved investigations remain recorded below with evidence.

## Open items

### UX-01 — Accessibility review of redesigned workspaces

- **Status:** Open; Mission 13 verified representative customer keyboard navigation, focus visibility, responsive reflow, and reduced-motion styling. Full assistive-technology and workspace-wide audit remains outstanding.
- **Scope:** Customer, branch, and head-office surfaces; focus order and return behavior for native dialogs/drawers; keyboard-only completion of navigation and forms; screen-reader labels/announcements; contrast; text resizing and 200% zoom; reduced motion; narrow viewports; and RTL behavior if/when a supported RTL language is selected.
- **Acceptance:** Document the tools and browser/device used; check representative critical paths in each workspace; fix verified defects; add regression tests for behavioral issues; and record any remaining limitation. Do not claim WCAG conformance without a defined audit scope and evidence.

### PERF-01 — Illustrative storefront image loading and LCP hint

- **Status:** Open; Mission 13A sets the repeated below-fold product-card image usage to lazy while keeping the hero eager. The Next.js browser LCP hint for `/development-fixtures/illustrative-product-02.webp` still appears in final browser runs, so the underlying hint is unresolved.
- **Mission 13A evidence:** Full 34-test system-Chrome Playwright run repeatedly emitted the hint. The repeated lazy card use alone did not suppress it. Existing asset sizes were inspected (approximately 76.5–202.9 KB across five WebPs); no claim about measured real-user LCP is made.
- **Scope:** Review which image is actually above the fold, its rendered dimensions and responsive behavior, priority/eager loading versus lazy loading for below-fold copies, and delivered file size. Avoid eagerly loading every use of the same asset.
- **Acceptance:** Confirm the rendered LCP element at representative mobile and desktop sizes; set an appropriate loading strategy per use; inspect browser output and production behavior; retain clear illustrative-content labeling. Revisit sizing/compression when approved product photography is supplied.

### UX-02 — Development indicators and screenshot polish

- **Status:** Open; the framework's development indicator and app local-preview affordances remain visible. Final mobile screenshots show the Next.js development indicator obscuring the Explore tab icon. The full-page capture also extends the viewport and overlays fixed navigation by capture design, but the separate in-viewport footer clearance and link-click assertions passed at 360, 390, and 430 CSS px.
- **Scope:** Distinguish Next.js tooling from application UI. Keep any required local-only indicator accurate and discreet; ensure development workspace switching is unmistakably a preview convenience and not sign-in or authorization. Determine whether screenshot/review runs should suppress framework tooling using a supported local-only mechanism.
- **Acceptance:** Review customer, branch, and head-office screenshots at mobile and desktop widths; confirm no indicator obscures app controls or essential content; preserve clear disclosure that data is local development data and workspace switching grants no permissions. Do not remove necessary development disclosure or alter production configuration as part of visual polish.

### HYD-01 — Investigate browser-injected form style hydration warning

- **Status:** Open; reproduced again in the 6 December 2026 isolated system-Chrome governance run, including its compliance search and category inputs. The application's source still has no caret-color rule or inline style.
- **Evidence:** The browser hydration diff shows an extra `style={{caret-color:"transparent"}}` attribute on form controls that is absent from server-rendered markup. A repository search of `src/`, `tests/`, and `public/` found no `caret-color`/`caretColor` rule or inline style. Inspection of the installed Playwright `coreBundle.js` found screenshot preparation code that temporarily sets inline `caret-color: transparent` when caret hiding is enabled and restores the prior inline value afterward. The warning appeared in the Playwright run, so screenshot capture timing is a plausible contributor, but the evidence does not establish that this caused the hydration mismatch. The governance archive/restore test passed in isolation (2 tests including auth setup); no application source change was made.
- **Next check:** Compare a clean supported browser run with screenshots disabled against a run that captures screenshots before hydration settles, and inspect the DOM before and after capture. Keep the warning open until this isolates the cause or confirms it does not recur in a clean supported environment.

### PREVIEW-01 — Verify PDF preview rendering across supported browsers

- **Status:** Open; the protected inline PDF route and preview iframe contract pass, but the PDF document surface is blank in headless Chrome screenshots.
- **Evidence:** Mission 09A produces a valid synthetic one-page PDF; the protected route returns `application/pdf`, inline disposition, and `nosniff`, and the browser test verifies the preview iframe is present on desktop and mobile. Headless Chrome's captured iframe surface did not paint readable PDF content. The secure download fallback works. Image previews render in the same dialog.
- **Acceptance:** Test the preview in a regular supported browser and at mobile/desktop widths; verify visible content, loading/error behavior, access denial, and keyboard navigation. If the browser viewer limitation persists, provide an accessible replacement preview or make the fallback explicit without relaxing file authorization.

### UX-03 — Audit Visual Studio editor accessibility and mobile interaction

- **Status:** Open; Mission 12 includes labeled native controls, a named canvas preview, keyboard-operable buttons, and responsive controls, but this is not a full accessibility audit.
- **Scope:** Test keyboard-only operation and screen-reader announcements for the canvas preview, crop/adjustment controls, collection forms, asset review decisions, unsaved-edit confirmation, comparison labels, and version selection. Review control ordering and touch target size at narrow widths and 200% zoom. The canvas does not provide direct manipulation or pinch zoom; numeric crop/resize controls are the current fallback.
- **Acceptance:** Complete representative desktop and mobile screen-reader/keyboard flows, record browser and assistive technology, address verified defects, and avoid claiming conformance without a defined audit.

### PERF-02 — Provide appropriately sized protected media previews

- **Status:** Open; Visual Studio currently serves existing protected asset bytes to grid thumbnails and previews, without a thumbnail derivative or image CDN.
- **Scope:** Measure image decoding, memory and transfer volume for a large library of maximum-size local assets. Consider local-generated thumbnails or responsive private variants, while preserving source bytes, media authorization and cache privacy. Review canvas memory behavior on low-memory mobile devices.
- **Acceptance:** Capture measured transfer/decode behavior for representative files and viewports; size previews without exposing storage keys or public URLs; verify authorization and original-file integrity after any derivative/thumbnail work.

## Resolved investigations

### BUILD-01 — Windows Next.js static-generation EPERM

- **Status:** Resolved as an execution-environment issue; no application build workaround was required.
- **Evidence (29 November 2026):** Three builds using restricted sandbox writes failed with `EPERM` creating generated `.segments` paths that varied by route and output directory. The same source completed two optimized builds, each generating all 58 static pages, when run with local workspace write access outside that restriction. The first pass also completed a production smoke test; public routes returned 200 and development-only mutation/API paths returned 404. This distinguishes a sandbox filesystem boundary from application build failure; it does not change normal file permissions or install infrastructure.
- **Operational note:** For this restricted executor, run build with approved local workspace write access and a distinct `NEXT_DIST_DIR`; remove only generated `tsconfig.json` includes afterward. `tsconfig.json` was restored and has no content diff at closure.

## Workflow

- New engineering follow-ups should have an identifier, state, scope, and observable acceptance condition.
- When a change resolves an item, link its evidence (tests, screenshots, or documented review) and mark it complete; do not delete the history of a known issue without recording the resolution.
- Product, legal, data, and commercial blockers remain tracked in `docs/OPEN_CLIENT_DECISIONS.md`, not reclassified as engineering defaults here.
