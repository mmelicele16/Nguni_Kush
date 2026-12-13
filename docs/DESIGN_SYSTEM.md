# Nguni_Kush design system

## Status and scope

The client has now directly requested a full visual reset using the supplied Nguni_Kush logo as provisional brand artwork. The active direction is warm parchment, charcoal ink and deep forest green, with restrained olive and brass accents. Use the mark without letting its palette dominate every surface. This supersedes the earlier Mission 13B dark customer palette and is not a final brand approval. It does not verify product imagery or copy, image rights, business details, or legal approval.

The system supports three related but distinct experiences:

- **Customer storefront:** mobile-first and app-like, with a clear branch context and customer-focused navigation.
- **Branch workspace:** efficient local operations with mobile section navigation and a desktop sidebar.
- **Head-office console:** a serious, structured management interface, especially on desktop, with its own organisation navigation treatment.

This is a UI standard, not authorization or a guarantee that a represented workflow is operational. Keep local previews and fixture content clearly identified. Preserve existing domain contracts, server-side security boundaries, data ownership, and compliance gates.

## Source of truth

- CSS tokens and shared visual rules: `src/app/design-system.css`.
- Base/reset styles: `src/app/globals.css`.
- App composition: `src/app/layout.tsx`.
- Shared shell and navigation: `src/components/workspace-shell.tsx`, `src/components/workspace-mobile-navigation.tsx`, `src/components/branch-context-select.tsx`, and `src/components/development-workspace-switcher.tsx`.
- Shared icon, brand, account, and empty-state primitives: `src/components/app-icon.tsx`, `src/components/brand-mark.tsx`, `src/components/account-dialog-button.tsx`, and `src/components/workspace-empty-state.tsx`.
- Product-facing patterns: `src/features/storefront/components/`.

Extend these sources and patterns instead of building parallel styles or controls. Add a shared component when the same interaction is needed in more than one module; keep one-off domain presentation local to its feature.

## Visual language

The active application palette is restrained: warm parchment page surfaces, deep forest navigation and actions, charcoal ink, and quiet olive or brass accents. Use colour to establish hierarchy and status, not as decoration. Customer pages are image-led and editorial without oversized mobile heroes. Branch and head-office retain distinct navigation and scope while sharing the same interface language. The supplied retail interior is only an illustrative atmosphere reference and must be labelled as such; it is not a verified Nguni_Kush location. Product imagery and all represented product details remain synthetic or unverified unless the client confirms them.

Use clean sans-serif typography for application surfaces. Keep headings compact, especially on mobile. Operational screens prioritize legibility, scanability, aligned labels, and compact hierarchy. Do not use display type to inflate routine management views or introduce oversized mobile heroes.

### Current CSS token values

Treat these as the current approved starting values. Add or revise tokens deliberately in `design-system.css`; avoid scattered near-duplicates and hard-coded one-off colours.

| Token | Current value | Intended use |
|---|---|---|
| `--customer-bg` | `#f3efe5` | Customer application page surface |
| `--customer-surface` | `#fffdf7` | Customer cards and dialogs |
| `--customer-surface-raised` | `#f6f1e7` | Raised customer controls |
| `--customer-line` | `#ded7c9` | Customer borders and separators |
| `--customer-text` | `#24241e` | Customer primary text |
| `--customer-muted` | `#6c6c61` | Supporting customer text |
| `--customer-olive` | `#67734c` | Restrained accent/status |
| `--workspace-paper` | `#f1ede3` | Workspace application background |
| `--workspace-surface` | `#fffdf7` | Workspace content surfaces |
| `--workspace-line` | `#ddd6c8` | Workspace borders and separators |
| `--workspace-ink` | `#24261f` | Workspace primary text |
| `--workspace-muted` | `#686b61` | Supporting workspace text |
| `--workspace-forest` | `#51613d` | Workspace action/link accent |
| `--color-paper` | `#f5f4ed` | Legacy neutral token for unthemed legacy widgets; migrate when touched |
| `--color-surface` | `#fffefa` | Legacy neutral token for unthemed legacy widgets; migrate when touched |
| `--radius-card` | `1.1rem` | Customer-facing cards |
| `--radius-pill` | `999px` | Pills and compact status shapes |
| `--focus-ring` | `0 0 0 3px rgb(66 111 82 / 32%)` | Shared focus treatment |

Some existing selectors use context-specific values in addition to these root tokens. Consolidate them when touching the relevant styles, without broad visual changes unrelated to the feature.

## Layout and responsive behavior

- Design mobile-first. Customer pages combine considered editorial imagery and a usable shopping-style catalogue while remaining clearly non-operational for this local preview.
- Avoid oversized hero sections on phones. Put branch context, primary task, and useful content early in the viewport. Keep hero headings at application scale and image panels rectangular; avoid circular image masks or overlays that obscure the reference image.
- Use the established customer bottom navigation on narrow screens and branch/head-office mobile navigation patterns. Keep management workspace switching in the discreet development preview affordance; it is not customer navigation or authentication.
- At desktop widths, retain a clear content column and structured sidebar navigation for management. Head-office screens should support information-dense work without becoming crowded.
- The current shared responsive breakpoints are around `47rem` and `62rem`, with a narrow-screen refinement below `23rem`; customer content also uses a wide-layout adjustment at `75rem`. Follow existing media-query patterns and test actual content wrapping rather than relying only on breakpoint names.
- Use logical properties, flexible grids, `minmax(0, 1fr)`, and safe-area insets where fixed mobile navigation is present. Prevent page-level horizontal overflow.
- Do not let fixed navigation obscure content or focused controls. Reserve bottom space and check drawers/dialogs against short viewports.

### Customer home page (approved 2026-12-13)

The project owner chose "option A" from three home page directions and asked for the same single-column arrangement on phone and desktop. It keeps the existing palette and replaces the earlier hero, numbered branch cards and development notices on `/` only.

- Order: one-line demonstration notice, header, full-width shop photo, headline, branch dropdown, a divider drawn from the triangle band in the logo, four demonstration goods, the managed information carousel, footer.
- Choosing a branch in the dropdown records the preference only. A separate "View" link opens the branch page, so keyboard users can move through the options without being navigated away.
- Headlines use Besley (`--font-besley`, self-hosted by `next/font`), chosen to sit close to the logo lettering. Body text is unchanged.
- The notice "Demonstration site. No real orders, payments or deliveries." and the line "Demonstration items, not real stock." must stay visible while the content is fixture data.
- The shop photo is a third-party reference image, captioned as not being a Nguni Kush shop. Replace it with an owned, licensed photo before any use beyond the client demo.

## Components and interaction patterns

- **Navigation:** preserve distinct customer, branch, and head-office information architecture. Use the existing active states and accessible names. Branch selection changes preview context only; it is not an authorization decision.
- **Buttons and forms:** use the shared button hierarchy and native controls. Label fields, group related inputs, show validation beside the affected field, and preserve a clear save/cancel path for edits. Disabled controls must communicate why when the reason is not obvious.
- **Cards:** use for a coherent item or summary, not as generic dashboard decoration. Do not fill empty data areas with fabricated metrics.
- **Tables:** use for structured, searchable desktop management data. Provide an appropriate small-screen alternative, such as the existing branch directory cards, instead of forcing a wide table onto a phone.
- **Drawers and dialogs:** use for focused secondary tasks or selection. Give each an accessible name, keyboard operation, Escape/close behavior, sensible focus behavior, and a visible close action. Use the current native-dialog sheet/panel treatment where suitable.
- **Status:** pair colour with text, icon, or another non-colour cue. Do not imply a compliance approval, commercial availability, or completed operation based solely on a visual status treatment.
- **Brand and media:** use the supplied mark provisionally through `BrandMark`; do not create a final logo. Keep supplied concept photography clearly identified as illustrative/unverified until the client verifies the underlying content and rights.

## Content and information hierarchy

- Prioritise the task and next useful action. Prefer concise labels and short supporting copy.
- Avoid fabricated metrics, placeholder activity presented as real, repeated disclaimers, and unnecessary explanatory paragraphs.
- Use empty states to state what is absent and, where appropriate, the next safe action. Do not suggest enabling a gated feature.
- Keep all branches, addresses, products, pricing, business policies, and compliance claims grounded in confirmed requirements or explicitly labelled development fixtures.
- Do not add purchase, payment, order acceptance, delivery, collection, commercial promotion, or regulated publication affordances while their gates remain disabled.

## Required states

For each implemented workflow, design and verify the relevant states:

- **Loading:** show stable structure or a concise progress indication; avoid layout jumps where practical.
- **Empty:** identify the absence of records without inventing data and state the next appropriate step.
- **Error:** explain the issue safely, retain recoverable user input, and give a retry or recovery path when available.
- **Success:** confirm the completed action and its result without overstating persistence or authorization.
- **Disabled:** show a clear disabled treatment and reason where needed. Regulated actions must fail closed on the server as well as appear disabled in the UI.
- **Permission denied:** explain that access is unavailable without leaking protected records or treating a hidden control as the security mechanism.

## Accessibility and quality baseline

- Use semantic landmarks, headings in a useful order, associated form labels, descriptive accessible names, keyboard operation, and visible focus.
- Keep target sizes practical on mobile, maintain readable wrapping at narrow widths and zoom, and do not convey status by colour alone.
- Respect `prefers-reduced-motion`; avoid motion that is required to understand a state.
- Check contrast, dialog/drawer focus behavior, keyboard navigation, responsive overflow, and content at zoom as applicable. The backlog records accessibility reviews that have not yet been completed; do not describe them as passed.

## Verification and screenshots

For every significant new screen or interaction:

1. Add behavior tests tied to the acceptance criteria, including loading/error/empty/disabled paths where relevant.
2. Run TypeScript, lint, relevant unit/component tests, and production build; run Playwright for user journeys and responsive critical paths when available.
3. Review the screen at representative phone, tablet, and desktop widths, including the actual form/table/dialog content and fixed navigation.
4. Capture and retain local screenshots for significant screens using the existing Playwright screenshot conventions. Screenshots are development artifacts, not proof of legal or production readiness.
5. Record failed or unavailable checks and any remaining visual/accessibility issues in the acceptance record and `docs/ENGINEERING_BACKLOG.md`.

## Known follow-up issues

See [`ENGINEERING_BACKLOG.md`](ENGINEERING_BACKLOG.md) for outstanding accessibility review, illustrative-image loading/performance, and development-indicator polish. This visual refresh follows the client's direct request and does not authorize external infrastructure or commercial activation.
