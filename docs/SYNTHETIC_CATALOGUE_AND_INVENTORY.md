# Synthetic Merchandise Catalogue and Inventory

## Scope and status

This is a local development-only demonstration dataset and interface. It contains neutral merchandise concepts only. The products, descriptions, artwork, branch associations, quantities and ZAR values are synthetic. They do not describe client stock, approved product claims, actual prices, tax treatment, availability or an offer to sell. Internal product records remain drafts. A separate isolated development commerce simulation can exercise test baskets/orders; real purchases, payment processing, fulfilment and regulated product publication are not implemented or enabled.

## Data ownership

- Shared product identity, category, description, configurable attributes, media associations, draft/review status and revision history live in the existing Product Information Management tables.
- `local_synthetic_catalogue` contains the demo-only synthetic ZAR amount and relationship to the neutral inventory fixture. It is explicitly separate from actual product information and commercial listing/pricing policy.
- `local_synthetic_catalogue_listings` contains branch association and local demo visibility. The current fixture is associated with four generic branches, with no claim that actual branch availability or stock is equal.
- Branch quantities, low-stock thresholds, movements and count events remain in the existing inventory tables. Each of 40 fixtures receives a distinct zero-quantity row per development branch. No stock quantity is inferred from the synthetic display amount.
- Two individual locally authored WebP illustrations per item are attached as draft media assets to the PIM record. The SVG source illustrations and generator are retained locally under the public development-fixture folder. Media metadata is also seeded into the protected library; original/derivative workflow remains governed by media provenance and review controls. The current media provenance enum has no `original_illustration` value, so these authored illustrations retain `unknown_source` while their source and ownership fields explicitly describe their local synthetic origin. They are not labeled as product photographs or AI-generated images.

## Development access

The customer demonstration catalogue is read-only and contains only synthetic, draft-labelled neutral records. Branch and head-office inventory reads and mutations use the existing local identity permissions, server-side branch scope, CSRF and same-origin protections, SQLite transactions and append-only movement/count records. Head-office consolidated reads require explicit head-office scope. Branch staff receive only their assigned branch. The local development workspace switcher does not grant permissions.

## Repeatable seed and migration behavior

Migration `013_synthetic_merchandise_catalogue.sql` adds the isolated synthetic listing tables. `seedSyntheticCatalogue` inserts deterministic records with `ON CONFLICT DO NOTHING`; a database restart does not reset existing stock, listing values, edits, or uploaded media. The seed creates only missing local synthetic artwork copies in ignored `.local/media/`. The fixture content is now the nine ngunikush.co.za demonstration products in `src/data/sqlite/synthetic-catalogue-fixtures.json` with their images in `public/development-fixtures/catalogue/` (the earlier illustration generator script was removed). See the Step 6 decision in `docs/ENGINEERING_DECISIONS.md`: prices are in coins, and cannabis-related items are display-only behind the fail-closed regulated gate. It does not overwrite local media copies already in `.local/media/`.

## Step 6 update

The catalogue now holds the nine products shown on the ngunikush.co.za demonstration site (3 pre-rolls, 4 edibles, 2 merch). Pre-rolls and edibles carry `regulated_gate = 1` and cannot be added to a basket or checked out; Cap and T-shirt can. Prices display as coins. These are unverified demonstration fixtures, not real inventory or commercial offers.

## Current interface

- `/merchandise` provides search, category filters, sorting, generic branch context, item cards and development-only disclosures.
- `/merchandise/[productId]` provides details, attributes, a two-view illustrative gallery, internal review status and a link to product information management. There are no purchase or fulfilment controls.
- `/head-office/products` uses the existing PIM workflow. Demo records appear as drafts and their media remains associated through the existing PIM/media contract.
- `/branch/inventory?branchId=development-branch-01` and the other three placeholders provide branch-scoped inventory.
- `/head-office/inventory` initially requests the authorized consolidated inventory view; head-office users can filter by branch. Stock adjustments, receipts, thresholds, count reconciliation, movement history and actor attribution use the existing inventory API and adapter.

## Limits

The generated vector illustrations are UI fixtures rather than actual product photographs. Synthetic monetary values are not real prices, and the catalogue is not a commercial listing. Product images and record content are draft and not reviewed for production. The neutral inventory interface does not include reservation, sales deduction, transfer, purchase-order or fulfilment workflows. Those require separate requirements and approvals. Public catalogue and regulated product models remain subject to the open client decisions and compliance activation gates.
