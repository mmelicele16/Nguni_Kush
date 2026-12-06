CREATE TABLE local_synthetic_catalogue (
  product_information_id TEXT PRIMARY KEY NOT NULL REFERENCES product_information_records(id) ON DELETE RESTRICT,
  synthetic_price_zar_cents INTEGER NOT NULL CHECK(synthetic_price_zar_cents BETWEEN 100 AND 100000000),
  inventory_item_id TEXT NOT NULL UNIQUE REFERENCES local_inventory_items(id) ON DELETE RESTRICT,
  development_fixture INTEGER NOT NULL DEFAULT 1 CHECK(development_fixture=1),
  internal_review_status TEXT NOT NULL DEFAULT 'draft' CHECK(internal_review_status IN ('draft','pending_review','internally_accepted'))
);
CREATE TABLE local_synthetic_catalogue_listings (
  product_information_id TEXT NOT NULL REFERENCES local_synthetic_catalogue(product_information_id) ON DELETE RESTRICT,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  visible INTEGER NOT NULL DEFAULT 1 CHECK(visible IN (0,1)),
  PRIMARY KEY(product_information_id,branch_id)
);
