# Current milestone

**M4 — Cart + delivery** — 🟢 COMPLETE (mock data, 30 unit tests). Open carry-over: M2 Supabase provider still untested against a live project.

| # | Milestone | Status |
|---|-----------|--------|
| M1 | Scaffold, schema, landing page, age gate | 🟢 |
| M1b | Presentation-only demo shop (`/demo`) | 🟢 |
| M2 | Auth + 4-step registration + ID upload + gated `/menu` | 🟢 mock / 🟡 Supabase live-test pending |
| M3 | Member catalogue: grid, filters (category/effect), search, sort, quick-view, ratings | 🟢 |
| M4 | Cart + delivery logic (metro same-day, free over R850) | 🟢 |
| M5 | Checkout: EFT + proof upload, card placeholder; admin verification/payment review | ⚪ |
| M6 | Security review, POPIA/legal review, rate limiting, deploy | ⚪ |

Next up: **M5** (checkout: EFT + proof of payment, order creation, admin review). Strongly recommended first: apply schema to a Supabase project and live-test it — M5 writes real orders and needs the DB.
