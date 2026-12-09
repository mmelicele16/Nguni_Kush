-- Step 6: replace the neutral synthetic merchandise with the products shown on
-- the ngunikush.co.za demonstration site, and add a fail-closed regulated gate.
--
-- regulated_gate=1 marks cannabis-related items (pre-rolls and edibles). They
-- remain display-only: the simulation checks the gate on the server and the
-- gate cannot be enabled by configuration (see src/lib/compliance).
ALTER TABLE local_synthetic_catalogue ADD COLUMN regulated_gate INTEGER NOT NULL DEFAULT 0 CHECK(regulated_gate IN (0,1));

-- Retire the earlier neutral synthetic items without deleting them: orders keep
-- immutable snapshots and foreign keys are RESTRICT. Open baskets that still
-- hold a retired item are emptied of that item because it can no longer be sold.
UPDATE local_synthetic_catalogue_listings
   SET visible = 0
 WHERE product_information_id LIKE 'pim-demo-%' AND product_information_id NOT LIKE 'pim-demo-nk-%';
DELETE FROM local_simulation_basket_lines
 WHERE product_information_id LIKE 'pim-demo-%' AND product_information_id NOT LIKE 'pim-demo-nk-%';
