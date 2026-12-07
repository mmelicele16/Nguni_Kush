# Nguni Kush

Private, members-only botanical wellness & lifestyle collective (South Africa, ZAR).

## Stack
Next.js 15 (App Router) · React 19 · Tailwind v4 (`@theme` in `src/app/globals.css`) · TypeScript strict · Supabase (schema in `supabase/migrations`) · mock data in `src/data` until Step 2.

## Commands
`npm run dev` · `npm run typecheck` · `npm run lint` · `npm run build`

## Rules specific to this project
- **Gating is server-side.** Resolve access via `getSession()` (`src/lib/session.ts`) in server components. Never ship member prices/products to a guest in HTML or JSON. The age gate is UX only, not access control.
- **Never wrap `cookies()`/session reads in a try/catch without `await connection()` first** — it swallows Next's dynamic signal and prerenders gated pages as guest (see `src/lib/session.ts`).
- Auth backends live behind `src/lib/auth` (`mock` default, `supabase`). Mock is dev-only and hard-disabled in production. Server Actions re-validate everything; client validation is UX only.
- Money is integer ZAR cents. Format only via `formatZar`.
- ID documents / proof of payment: private buckets only, path stored in DB, never public URLs. See `docs/COMPLIANCE_NOTES.md`.
- Avoid medical claims in copy; keep "benefit" wording as traditional-use/tags.

- **Demo shop is isolated.** Everything under `src/demo/` and `src/app/demo/` is a presentation-only prototype: fictional products, localStorage basket, no network calls, no real data inputs, persistent "DEVELOPMENT DEMONSTRATION" banner. Do not import from `src/demo` into real commerce code (or vice versa) — rebuild real checkout separately in M4/M5.

## Resume order
`docs/HANDOVERS/LATEST_HANDOVER.md` → `docs/MILESTONES/CURRENT_MILESTONE.md`.
