# Local neutral merchandise simulation

## Scope and status

This is a development-only simulation for the demonstration merchandise catalogue (originally 40 synthetic neutral records from Mission 13B.3, replaced in Step 6 by nine ngunikush.co.za demonstration products). It is not an online shop, offer, accepted order, payment system, inventory reservation, delivery or fulfilment workflow. It contains no regulated products and does not move money. Commercial capability gates remain disabled.

The fixture prices are synthetic ZAR amounts and must not be treated as client prices. The test bundle rule is deliberately local and illustrative: when the basket has at least three distinct items and at least three total units, 10% is deducted from the least expensive line's single unit price. This rule exists to exercise a discount calculation only; it is not a business promotion or approved commercial policy.

## Customer routes

- `/merchandise` and `/merchandise/[productId]`: browse synthetic fixtures and open item details. A signed-in identity with the `customer-preview` role can add a product to its selected placeholder-branch test basket.
- `/basket`: edit quantities or remove items; totals and the illustrative bundle deduction are returned by the server.
- `/checkout`: submit a synthetic tester label, an email address in the reserved `.test` namespace, and select one of three simulation outcomes.
- `/orders` and `/orders/[orderId]`: view only the signed-in identity's persisted simulation history and detail.
- `/head-office/simulation-orders`: inspect persisted simulation records with the explicit `simulation.orders.read` grant and head-office scope.

Sign-in uses the existing local identity system. A product detail can be browsed without sign-in, but writing a basket or checking out requires the local `simulation.checkout` permission. The customer-preview role receives that permission through migration 014. Head-office administrators, reviewers and read-only auditors receive the separately scoped simulation report permission; branch roles and the system bootstrap administrator receive no implicit report access.

## Storage and integrity

SQLite migration `014_local_commerce_simulation.sql` adds simulation-only tables, not the business order/payment schema:

- `local_simulation_baskets` and `local_simulation_basket_lines` are keyed to the authenticated local identity and one of the four generic development branches.
- `local_simulation_orders` and `local_simulation_order_lines` hold immutable test-order snapshots and are marked `development_fixture=1`.

Basket writes and order creation run in SQLite write transactions. Product identifiers and current synthetic prices are reloaded from the branch-visible synthetic catalogue on the server. The browser cannot supply prices or totals. Quantities are whole values from 1 to 20 per item, with at most 20 distinct lines. Customer history queries include the authenticated identity in their predicates; a different identity cannot read an order by guessing its ID. Management reports require both the explicit report permission and head-office role scope.

Checkout submission keys are unique per identity. Repeating an identical submission returns the existing order; reusing the key with different branch, customer or outcome details is rejected. A successful simulated outcome empties the basket; failed and cancelled outcomes preserve it for retry scenarios. The order snapshot records the chosen outcome and synthetic totals; it does not create payment, sales, stock movement or fulfilment records. A separate append-only access audit row records each newly created simulation order.

## Step 5: simulated manual EFT and proof-of-payment review

Checkout now offers a payment-method choice. **Simulated outcome** keeps the original success/failure/cancellation buttons. **Manual EFT (simulated)** records an order snapshot with status `simulated_eft_pending`, empties the basket, and opens an EFT panel on `/orders/[orderId]` showing placeholder bank details (`NOT-A-REAL-ACCOUNT`), the order reference as payment reference and the server-calculated synthetic amount. **Card** is shown disabled; the API rejects a `card` outcome with HTTP 400 and no card data is ever collected.

The customer uploads a synthetic proof (PDF, JPEG, PNG or WebP, at most 5 MiB, identified from file bytes) through `POST /api/dev/simulation/payments/[paymentId]/proof`. The route requires a same-origin CSRF-protected session with `simulation.checkout`, accepts only a single `file` field, and only for the caller's own payment (another identity's payment returns 404). Files are written to the ignored `.local/simulation-payment-proofs/` directory with random names; failed transactions remove the written file. Original filenames are not stored.

Head office reviews at `/head-office/simulation-payments` ("Test payments"). Listing requires `simulation.orders.read` with head-office scope; viewing proof bytes (`GET /api/dev/management/simulation/proofs/[proofId]/file`) and deciding (`POST /api/dev/management/simulation/payments/[paymentId]/review`) require the new `simulation.payments.review` permission (head-office administrators and reviewers; not read-only auditors or branch roles). Decisions carry the payment version for optimistic concurrency (stale versions return 409), a rejection needs a 3–500 character reason, and reviewers cannot decide their own payment. A rejected payment can be re-proved by the customer; a verified one is final.

Payment status transitions, version increments and append-only proofs/reviews are enforced by SQLite triggers in migration 015, not only by application code. Proof submissions and review decisions are recorded in `access_audit_events` (`simulation.payment_proof_submitted`, `simulation.payment_reviewed`) without file contents. A verified decision never changes the order snapshot, moves money, accepts an order, adjusts inventory or starts fulfilment; regulated capability gates remain disabled.

**Verification (8 December 2026):** TypeScript, ESLint and the production build passed. Vitest: 39 files, 175 tests passed, including new payment-validation unit tests, API security tests (CSRF, ownership, permission and scope denials for customer, auditor and branch roles, forged type/amount/card rejection, stale-version and missing-reason rejection, self-review block, production fail-closed) and a migration-preservation test. Playwright (installed Chrome via `PLAYWRIGHT_USE_SYSTEM_CHROME=1`, desktop project): the new `step5-simulated-eft.spec.ts` journey (EFT order, disguised-file rejection, upload, head-office reject with reason, re-upload, verify) and the existing Mission 13B.4 simulation journey both passed. Screenshots are under the ignored `.local/verification/step5/`. Not run: the full 52-test e2e suite and the mobile project for these screens.

## Operational limits

The pages, APIs and data source fail closed outside `NODE_ENV=development`. No external payment provider, Supabase, Docker, hosting or storage service is used. Local database records live in the ignored `.local` directory and persist across application restarts. Re-seeding the catalogue does not overwrite saved baskets or test orders. These fixtures and credentials are local-only and should not be imported as business data.

## Mission 13B.4 verification record

**Automated checks (2 December 2026):** TypeScript and ESLint passed. The focused SQLite/API tests passed all eight tests, covering server-calculated prices and bundle totals, malformed and forged-price rejection, separate identity/branch baskets, all three outcomes, idempotent creation, basket/order restart persistence and explicit management access. The full Vitest run completed with 31 files and 139 tests passing; one existing Mission 13B.3 fixture test exceeded its fixed 30-second per-test timeout under the full-suite load. Rerunning that unchanged catalogue test alone passed in 6.9 seconds. The final isolated optimized production build passed compilation, TypeScript and static generation (79/79 pages); Next's sandboxed build attempt had first failed with a generated-directory `EPERM`, so the successful local retry used the approved workspace write permission. The build-generated `tsconfig.json` include entries and isolated build output were removed after completion.

**Browser verification (7 December 2026):** The first targeted browser run exposed a real UI defect: the product detail page did not render the already-implemented quantity/add-to-basket control. `DemoProductDetail` now mounts that control only in development mode. The isolated system-Chrome journey passed with one worker and bounded timeouts. It verified account setup, sign-in, quantity selection, basket edit/removal, forged-price rejection, all three simulated outcomes, customer order history, management report access denial, and head-office inspection of persisted test orders. SQLite/API tests additionally verify successful outcomes and restart persistence. Screenshots are captured under the ignored `.local/verification/mission13b4/` directory: product detail, basket, checkout, failed-order confirmation, successful-order confirmation, and head-office test-order inspection.

## Step 6: demonstration catalogue and regulated gate

The simulation now sells the ngunikush.co.za demonstration merch (Cap, T-shirt) priced in coins; totals, EFT amounts and order history show coins and no rand conversion. Regulated items (pre-rolls and edibles) are shown but refused by the basket API (HTTP 400) and disabled in the UI. Verified by `sqlite-simulation-data-source.test.ts`, `simulation-payment-api.test.ts` and `tests/e2e/step6-regulated-gate.spec.ts`. See `docs/ENGINEERING_DECISIONS.md`.

## Step 6b: simulated delivery and collection

A successful or manual-EFT test order gets one simulated delivery (migration `017_simulated_delivery.sql`). It models no courier, address, dispatch, stock movement or fulfilment record, and the regulated fulfilment gate stays off. Statuses only exist so the customer timeline can be demonstrated end to end.

- **Choice at checkout.** `deliveryMethod` is `courier` (default) or `collection`. Retrying the same submission key with a different method is a 409. Failed and cancelled orders get no delivery.
- **States.** Courier: waiting for payment → preparing → dispatched → out for delivery → delivered, with a failed attempt that can be retried. Collection: waiting for payment → preparing → ready for collection → collected. A paid order starts at `preparing`; a manual-EFT order starts at `awaiting_payment` and moves to `preparing` automatically when head office verifies the payment. A rejected payment leaves it held.
- **Who advances it.** Head-office users with `simulation.delivery.manage` (administrator, reviewer) use `/head-office/simulation-deliveries` or `POST /api/dev/management/simulation/deliveries/{id}/advance` with `{expectedVersion,toStatus,note}`. Auditors can list but not advance. Nobody can advance the delivery of an order they placed themselves.
- **Integrity.** The transition table, the payment prerequisite and the append-only event history are enforced by SQLite triggers as well as application code. Every step writes an `access_audit_events` row (`simulation.delivery_advanced`).
- **Not covered.** Addresses, delivery fees, courier tracking and stock decrement are undecided client policy and are not implemented.
