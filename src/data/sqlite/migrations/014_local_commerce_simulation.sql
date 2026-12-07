INSERT INTO access_permissions(id,description) VALUES
 ('simulation.checkout','Create and view own neutral merchandise test orders'),
 ('simulation.orders.read','Inspect local neutral merchandise test orders');

INSERT INTO role_permissions(role_id,permission_id) VALUES
 ('customer-preview','simulation.checkout'),
 ('head-office-administrator','simulation.orders.read'),
 ('head-office-reviewer','simulation.orders.read'),
 ('read-only-auditor','simulation.orders.read');

CREATE TABLE local_simulation_baskets(
 id TEXT PRIMARY KEY NOT NULL,
 identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE CASCADE,
 branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(identity_id,branch_id)
);
CREATE TABLE local_simulation_basket_lines(
 basket_id TEXT NOT NULL REFERENCES local_simulation_baskets(id) ON DELETE CASCADE,
 product_information_id TEXT NOT NULL REFERENCES local_synthetic_catalogue(product_information_id) ON DELETE RESTRICT,
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 20),
 updated_at TEXT NOT NULL,
 PRIMARY KEY(basket_id,product_information_id)
);
CREATE TABLE local_simulation_orders(
 id TEXT PRIMARY KEY NOT NULL,
 reference TEXT NOT NULL UNIQUE,
 identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE RESTRICT,
 branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
 idempotency_key TEXT NOT NULL,
 customer_label TEXT NOT NULL CHECK(length(customer_label) BETWEEN 2 AND 80),
 customer_email TEXT NOT NULL CHECK(length(customer_email) BETWEEN 6 AND 160 AND customer_email LIKE '%.test'),
 status TEXT NOT NULL CHECK(status IN ('simulated_success','simulated_failure','simulated_cancelled')),
 payment_outcome TEXT NOT NULL CHECK(payment_outcome IN ('succeeded','failed','cancelled')),
 subtotal_zar_cents INTEGER NOT NULL CHECK(subtotal_zar_cents >= 0),
 discount_zar_cents INTEGER NOT NULL CHECK(discount_zar_cents >= 0),
 total_zar_cents INTEGER NOT NULL CHECK(total_zar_cents >= 0),
 bundle_rule TEXT NOT NULL,
 development_fixture INTEGER NOT NULL DEFAULT 1 CHECK(development_fixture=1),
 created_at TEXT NOT NULL,
 UNIQUE(identity_id,idempotency_key)
);
CREATE TABLE local_simulation_order_lines(
 order_id TEXT NOT NULL REFERENCES local_simulation_orders(id) ON DELETE RESTRICT,
 product_information_id TEXT NOT NULL REFERENCES local_synthetic_catalogue(product_information_id) ON DELETE RESTRICT,
 reference_snapshot TEXT NOT NULL,
 name_snapshot TEXT NOT NULL,
 category_snapshot TEXT NOT NULL,
 image_snapshot TEXT NOT NULL,
 unit_price_zar_cents INTEGER NOT NULL CHECK(unit_price_zar_cents >= 0),
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 20),
 line_total_zar_cents INTEGER NOT NULL CHECK(line_total_zar_cents >= 0),
 PRIMARY KEY(order_id,product_information_id)
);
CREATE INDEX local_simulation_orders_history_idx ON local_simulation_orders(identity_id,created_at DESC);
CREATE INDEX local_simulation_orders_branch_idx ON local_simulation_orders(branch_id,created_at DESC);
CREATE TRIGGER local_simulation_orders_no_update BEFORE UPDATE ON local_simulation_orders BEGIN SELECT RAISE(ABORT,'simulation order snapshots are immutable'); END;
CREATE TRIGGER local_simulation_orders_no_delete BEFORE DELETE ON local_simulation_orders BEGIN SELECT RAISE(ABORT,'simulation order snapshots are append-only'); END;
CREATE TRIGGER local_simulation_order_lines_no_update BEFORE UPDATE ON local_simulation_order_lines BEGIN SELECT RAISE(ABORT,'simulation order line snapshots are immutable'); END;
CREATE TRIGGER local_simulation_order_lines_no_delete BEFORE DELETE ON local_simulation_order_lines BEGIN SELECT RAISE(ABORT,'simulation order line snapshots are append-only'); END;
