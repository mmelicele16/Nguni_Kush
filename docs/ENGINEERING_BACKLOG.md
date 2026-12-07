# Engineering backlog

This is the project backlog for engineering quality follow-ups that do not block the approved local development direction. Items in Open are known and unverified; do not describe them as completed. Resolved investigations remain recorded below with evidence.

## Open items

### UX-01 — Accessibility review of redesigned workspaces

- **Status:** Partially addressed; Mission 13 verified representative customer keyboard navigation, focus visibility, responsive reflow, and reduced-motion styling. On 7 December 2026, a focused System Chrome run found and fixed the mobile workspace drawer closing before its client-side link navigation completed: drawer links now close it as navigation begins. A shared route-focus manager moves focus to the new page heading after client-side path changes; deterministic regressions cover customer branch directory/detail and workspace drawer destinations. Full assistive-technology and workspace-wide audit remains outstanding.
- **Scope:** Customer, branch, and head-office surfaces; focus order and return behavior for native dialogs/drawers; keyboard-only completion of navigation and forms; screen-reader labels/announcements; contrast; text resizing and 200% zoom; reduced motion; narrow viewports; and RTL behavior if/when a supported RTL language is selected.
- **Acceptance:** Document the tools and browser/device used; check representative critical paths in each workspace; fix verified defects; add regression tests for behavioral issues; and record any remaining limitation. Do not claim WCAG conformance without a defined audit scope and evidence.
- **Verification detail:** `redesign-responsive.spec.ts` exposed an intermittent drawer transition failure: a failed full run stayed on `/branch` after selecting “Media library”; its trace recorded a pending `/branch/media` RSC request without a response. The drawer now closes through Next.js `Link.onNavigate`, leaving route changes to complete before the destination-focus manager runs. Three focused System Chrome reproductions passed, and the complete System Chrome Playwright suite then passed 52/52 with one worker and bounded timeouts. Earlier full-run failures in governance detail and stale customer branch context were addressed by separate changes and did not recur. Native Chrome 200% zoom and full screen-reader review remain unverified.
  - **Branch-context follow-up (7 December 2026):** A focused customer journey now simulates a stale server-rendered Explore URL after a branch was selected. The navigation handler re-reads the validated saved branch at the interaction boundary and corrects stale listing and product destinations. The focused System Chrome journey passes 2/2. This addresses the previously intermittent missing-branch query; the full 52/52 System Chrome suite passed after both this fix and the drawer navigation fix.

### PERF-01 — Illustrative storefront image loading and LCP hint

- **Status:** In progress; loading behavior now distinguishes the customer hero, the first visible catalogue result, below-fold catalogue cards, and the lower-page information carousel. Focused System Chrome checks, optimized production build, and local production-runtime LCP measurements are complete; real-user/field performance remains unmeasured.
- **Earlier evidence:** Full 34-test system-Chrome Playwright run repeatedly emitted the hint. Five concept WebPs measured approximately 76.5–202.9 KB; no claim about measured real-user LCP was made.
- **Change:** The confirmed top-of-page retail hero and product-detail lead image use the Next.js 16 `preload` prop. The merchandise grid now eagerly loads only its first result at high fetch priority and leaves remaining cards lazy; the lower-page information carousel is lazy. The home page's below-fold product cards remain lazy.
- **Verification (7 December 2026):** The focused System Chrome run passed 8 customer/catalogue cases, including successful rendering of all 40 catalogue images and checks that only the first catalogue result is eager/high priority. The optimized build generated all 81 pages. Development console still reports a carousel LCP candidate after full-page screenshot capture; that capture expands the browser's visual viewport, so the warning does not establish that the carousel is an actual initial-viewport LCP element. A separate isolated production build was measured in six cold System Chrome sessions (three each at 390×844 and 1440×900), without network throttling. The rendered LCP candidate in all sessions was the local illustrative store-interior image, with observed LCP of 436–488 ms on mobile and 160–632 ms on desktop. Six optimized image requests transferred 85,614 bytes on mobile and 108,328 bytes on desktop; responseStart was 4–6 ms, DOMContentLoaded 58–76 ms, CLS 0–0.019, and there were no page errors. Raw local evidence is retained in ignored `.local/verification/lcp-production-2026-12-07.json`. These are lab observations on this machine, not field-user data or a performance guarantee. The item remains open for real-user/field measurement and review after approved product photography is supplied.
- **Acceptance:** Confirm the rendered LCP element at representative mobile and desktop sizes; inspect browser output and production behavior; retain clear illustrative-content labeling. Revisit sizing/compression when approved product photography is supplied.

### UX-02 — Development indicators and screenshot polish

- **Status:** Partially addressed; `next.config.ts` disables the Next.js development route indicator. System Chrome visual review of the live customer preview at 1440×900 and 390×844 found no visible Next tooling, no horizontal overflow, and a visible local-preview disclosure. Existing 1440px/390px branch and head-office captures also show the app's own preview indicator and no Next route badge. A complete review of every workspace control and route remains outstanding.
- **Evidence (7 December 2026):** Live customer screenshots are retained in ignored `.local/verification/live-preview-desktop-fresh-2026-12-07.png` and `.local/verification/live-preview-mobile-fresh-2026-12-07.png`. The preview process was restarted; use `http://localhost:3000/` for the local app. No application styling change was needed.
- **Scope:** Distinguish Next.js tooling from application UI. Keep the local-only disclosure accurate and discreet; ensure development workspace switching remains clearly a preview convenience, not sign-in or authorization. The full-page capture expands the document and can overlap fixed navigation by capture design; separate in-viewport clearance and link-click assertions passed at 360, 390, and 430 CSS px.
- **Acceptance:** Review customer, branch, and head-office screens at mobile and desktop sizes in the active preview; confirm no tooling or disclosure obscures controls; preserve clear local-data disclosure and the fact that workspace switching grants no permissions. Do not alter production configuration as part of screenshot polish.

### HYD-01 — Investigate browser-injected form style hydration warning

- **Status:** Open; a caret-style mismatch recurred in the full System Chrome regression and an isolated governance journey. Its cause remains unconfirmed.
- **Evidence:** Repository searches find no `caret-color`/`caretColor` style in application source. The previous bounded System Chrome comparison completed 3/3: clean navigation without screenshots and immediate screenshot capture during initial navigation both produced no caret hydration mismatch; a post-load screenshot explicitly showed Playwright temporarily adding `caret-color: transparent !important` to input inline styles and restoring the prior value. This turn’s browser logs again showed the exact injected style in React’s hydration diff while running screenshot-bearing management/governance tests. Inspection of installed Playwright Core’s `inPagePrepareForScreenshots` implementation confirms its screenshot path temporarily sets this inline property when caret hiding is enabled and restores it afterward (`node_modules/playwright-core/lib/coreBundle.js`, lines 23093–23106; screenshot preparation call at 23240). This establishes a plausible instrumentation source and a timing opportunity, but the prior negative screenshot comparisons and lack of a same-run no-screenshot control mean causality is not established. An isolated rerun of the governance test still emitted the warning. No application code was changed to suppress it.
- **Next check:** Capture the exact route, full React hydration diff, browser console timestamp, focused element, and screenshot timing from the same reproducing run; compare with screenshot capture disabled and inspect the inline style before hydration. Keep the cause unresolved until the warning can be tied to screenshot timing or another source.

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

- **Status:** Resolved as an execution-environment issue; no application code workaround was needed.
- **Evidence (29 November and 7 December 2026):** Three builds using restricted sandbox writes failed with `EPERM` creating generated `.segments` paths that varied by route and output directory. The same source completed optimized builds with local workspace write access and an isolated `NEXT_DIST_DIR`, generating all pages. On 7 December, the normal `.next` build failed at `EPERM` creating `.next/server/app/_not-found.segments/_not-found`, even after clearing only the stale `.next` output; `NEXT_DIST_DIR=.next-build-checkpoint npm run build` passed and generated all 81 pages. This identifies the default generated-output path as unreliable in this Windows workspace; the isolated build succeeds without changing business code.
- **Operational note:** Use an isolated `NEXT_DIST_DIR` for production builds in this workspace. Next.js may add type paths for that directory to `tsconfig.json`; remove only those generated entries afterward. `tsconfig.json` has no content diff after restoration.

## Workflow

- New engineering follow-ups should have an identifier, state, scope, and observable acceptance condition.
- When a change resolves an item, link its evidence (tests, screenshots, or documented review) and mark it complete; do not delete the history of a known issue without recording the resolution.
- Product, legal, data, and commercial blockers remain tracked in `docs/OPEN_CLIENT_DECISIONS.md`, not reclassified as engineering defaults here.
