# Handover — M4 complete (cart + delivery); M3/M2 notes below still apply

## M4 summary
- `src/lib/delivery.ts` (pure, tested): metro zones (JHB, PTA, CPT, DBN) get Same-Day Express (60–90 min, flat R99) + Standard; everywhere else Standard only (1–3 days, R65, FREE when subtotal is **strictly over R850**). `resolveDelivery` never trusts a requested method (falls back to the zone default).
- `src/lib/cart.ts` (pure, tested): cart = `{productId, qty}` only; `priceLines` always prices from the catalogue; qty clamped 1–10; unknown/sold-out lines excluded from totals; `sanitiseLines` hardens localStorage input (drops malformed, zero/negative qty; merges dupes).
- `src/lib/cart-context.tsx` (`nk_cart_v1`), `components/cart/*` (Add to cart on cards + quick view, header CartLink for members only), gated `/cart` with delivery selector (city/suburb prefilled from the session, choice saved in `nk_delivery_v1`), free-shipping progress bar, order summary. Checkout button is a disabled placeholder.
- Session now carries `deliveryCity`/`deliverySuburb` (mock + Supabase providers).
- `npm test` (Vitest): 30 tests — threshold boundaries R849.99/R850.00/R850.01, zone availability, tampered-method fallback, cart pricing/sanitising.
- Verified in browser: guest/pending blocked from `/cart` and get no cart UI/data; add from card and quick view; sold-out disabled; express/standard/free/under-threshold fees; non-metro drops express; qty cap 10; qty→0 removes; reload persistence; tampered localStorage (injected price, huge/negative qty, unknown id, sold-out id) neutralised; empty state; mobile layout (fixed a clipped-row overflow bug found here).

## Assumptions to CONFIRM with the business (all in `delivery.ts`)
1. "Over R850" = strictly greater (exactly R850.00 still pays shipping).
2. Express is a flat fee and not discounted by the free-shipping rule.
3. Fee amounts (R65 / R99) are placeholders.
4. Max 10 per line is arbitrary — and there may be legal per-order/possession limits for the real range.

## For M5 (must do server-side, don't reuse client state)
Re-price every order from the DB catalogue with `priceLines` + `resolveDelivery`; derive zone from the validated city; check stock and `status = active_member` in the same transaction; store totals in cents (schema CHECK constraints already enforce `total = subtotal + delivery - discount`). The cart's localStorage is untrusted input.

## M3 summary
`/menu` (server-gated) → `getMemberProducts()` → client `MemberCatalogue` (`src/components/catalogue/`): category chips, effect chips (ANY-of semantics), search, sort, ratings, potency/dosage badge, sold-out state, native-`<dialog>` quick view (focus trap, Esc, focus return, scroll lock via `body[data-modal-open]`). 15 placeholder products in `src/data/products.ts` (4 public, 11 members-only; potency numbers are fictional). No cart yet — M4.
Verified in browser: guest and pending users get no member data in the response (HTML checked for member-only strings); member filter/sort/search counts correct; quick view open/close by X, backdrop, programmatic close; mobile 375px layout, no horizontal overflow. Not verified: real keyboard Escape/Tab (synthetic events can't trigger native dialog Escape), screen-reader behaviour.
Open: `Product.ratingAverage/Count` are static numbers — no review system exists; filters are client-side state only (not URL-shareable).

# (M2) Handover — mock mode verified

## State
- M1: scaffold, `supabase/migrations/0001_init.sql`, landing page, 18+ gate.
- M1b: isolated presentation-only demo shop in `src/demo/` + `/demo/*` (fictional data, localStorage basket, no network).
- M2: auth + registration.
  - `src/lib/auth/` — `AuthProvider` interface, `mock.ts` (+ `mock-db.ts`, file store `.data/`, dev only, hard-disabled when `NODE_ENV=production`), `supabase.ts`. Chosen by `NEXT_PUBLIC_DATA_SOURCE` (default `mock`).
  - `/join` 4-step wizard (Account → Delivery → Verification → Agreement), `/login`, `/account` (status), `/menu` (server-gated placeholder), `/terms` + `/privacy` (DRAFT placeholders).
  - `getSession()` is real; `await connection()` before the try/catch keeps session-aware pages dynamic (a swallowed dynamic signal had made `/menu` static — fixed).

## Verified (mock mode, in browser)
Empty/invalid field errors per step · under-18 and "turns 18 tomorrow" rejected, "turns 18 today" accepted · oversize/wrong-type files rejected client-side · text file disguised as PNG rejected SERVER-side (magic bytes) and wizard returns to step 3 · successful register → pending status, phone normalised to +27, zone derived server-side, password hashed, ID stored as metadata only · pending user bounced from `/menu`, `/join`, `/login` · sign-out · wrong-password and unknown-email give the identical message · email case-insensitive · dev "Approve me" → `/menu` and landing shows prices, no lock banner, no member-only products in HTML. `typecheck`, `lint`, `build` pass.

## NOT verified / open
- **Supabase provider has never run against a real project.** Needs: create project, apply `0001_init.sql`, set env vars, disable/enable email confirmation deliberately, then re-run the same checklist. Registration writes use the service-role key (server-only) so they work before email confirmation.
- Duplicate-email registration path not exercised end-to-end in the browser.
- In mock mode the ID file is discarded (metadata kept) so no real ID lands on disk.
- No rate limiting / CAPTCHA on register & login yet (M6). No password reset, no email-verification UX beyond `/join/check-email`.
- No admin UI: approving/rejecting members is dev-button only (M5).
- ID retention period undefined (`id_document_purge_after` is null); Terms/Privacy text are drafts needing an attorney.
- `ID_ACCEPT`/5 MB cap and Server Action `bodySizeLimit: 6mb` must stay in sync.
- Schema: `agreement_ip` is stored (inet) — mention in privacy policy.
