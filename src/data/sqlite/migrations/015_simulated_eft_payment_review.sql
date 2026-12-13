-- Step 5 (local simulation only): simulated manual EFT, synthetic proof-of-payment
-- upload and head-office review. No money moves, no order is accepted, no stock or
-- fulfilment record is created, and the regulated paymentProcessing gate stays off.

INSERT INTO access_permissions(id,description) VALUES
 ('simulation.payments.review','Review synthetic proof of payment on local simulated EFT test orders');

INSERT INTO role_permissions(role_id,permission_id) VALUES
 ('head-office-administrator','simulation.payments.review'),
 ('head-office-reviewer','simulation.payments.review');

-- Rebuild the immutable order snapshot table to allow the simulated EFT path.
-- Existing rows are copied unchanged. DROP TABLE does not fire the append-only
-- triggers; they are recreated below. Child lines are moved aside first so the
-- foreign keys stay valid throughout.
CREATE TEMP TABLE local_simulation_order_lines_backup AS SELECT * FROM local_simulation_order_lines;
DROP TABLE local_simulation_order_lines;

CREATE TABLE local_simulation_orders_v2(
 id TEXT PRIMARY KEY NOT NULL,
 reference TEXT NOT NULL UNIQUE,
 identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE RESTRICT,
 branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
 idempotency_key TEXT NOT NULL,
 customer_label TEXT NOT NULL CHECK(length(customer_label) BETWEEN 2 AND 80),
 customer_email TEXT NOT NULL CHECK(length(customer_email) BETWEEN 6 AND 160 AND customer_email LIKE '%.test'),
 status TEXT NOT NULL CHECK(status IN ('simulated_success','simulated_failure','simulated_cancelled','simulated_eft_pending')),
 payment_outcome TEXT NOT NULL CHECK(payment_outcome IN ('succeeded','failed','cancelled','eft_pending')),
 payment_method TEXT NOT NULL DEFAULT 'simulated_outcome' CHECK(payment_method IN ('simulated_outcome','simulated_eft')),
 subtotal_zar_cents INTEGER NOT NULL CHECK(subtotal_zar_cents >= 0),
 discount_zar_cents INTEGER NOT NULL CHECK(discount_zar_cents >= 0),
 total_zar_cents INTEGER NOT NULL CHECK(total_zar_cents >= 0),
 bundle_rule TEXT NOT NULL,
 development_fixture INTEGER NOT NULL DEFAULT 1 CHECK(development_fixture=1),
 created_at TEXT NOT NULL,
 UNIQUE(identity_id,idempotency_key),
 CHECK((payment_method='simulated_eft') = (payment_outcome='eft_pending')),
 CHECK((payment_outcome='eft_pending') = (status='simulated_eft_pending'))
);
INSERT INTO local_simulation_orders_v2(id,reference,identity_id,branch_id,idempotency_key,customer_label,customer_email,status,payment_outcome,payment_method,subtotal_zar_cents,discount_zar_cents,total_zar_cents,bundle_rule,development_fixture,created_at)
 SELECT id,reference,identity_id,branch_id,idempotency_key,customer_label,customer_email,status,payment_outcome,'simulated_outcome',subtotal_zar_cents,discount_zar_cents,total_zar_cents,bundle_rule,development_fixture,created_at FROM local_simulation_orders;
DROP TABLE local_simulation_orders;
ALTER TABLE local_simulation_orders_v2 RENAME TO local_simulation_orders;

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
INSERT INTO local_simulation_order_lines SELECT * FROM local_simulation_order_lines_backup;
DROP TABLE local_simulation_order_lines_backup;

CREATE INDEX local_simulation_orders_history_idx ON local_simulation_orders(identity_id,created_at DESC);
CREATE INDEX local_simulation_orders_branch_idx ON local_simulation_orders(branch_id,created_at DESC);
CREATE TRIGGER local_simulation_orders_no_update BEFORE UPDATE ON local_simulation_orders BEGIN SELECT RAISE(ABORT,'simulation order snapshots are immutable'); END;
CREATE TRIGGER local_simulation_orders_no_delete BEFORE DELETE ON local_simulation_orders BEGIN SELECT RAISE(ABORT,'simulation order snapshots are append-only'); END;
CREATE TRIGGER local_simulation_order_lines_no_update BEFORE UPDATE ON local_simulation_order_lines BEGIN SELECT RAISE(ABORT,'simulation order line snapshots are immutable'); END;
CREATE TRIGGER local_simulation_order_lines_no_delete BEFORE DELETE ON local_simulation_order_lines BEGIN SELECT RAISE(ABORT,'simulation order line snapshots are append-only'); END;

-- One simulated EFT payment per EFT order. The only mutable simulation row; its
-- status transitions are enforced below and every change is versioned.
CREATE TABLE local_simulation_eft_payments(
 id TEXT PRIMARY KEY NOT NULL,
 order_id TEXT NOT NULL UNIQUE REFERENCES local_simulation_orders(id) ON DELETE RESTRICT,
 identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE RESTRICT,
 branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
 payment_reference TEXT NOT NULL UNIQUE,
 amount_zar_cents INTEGER NOT NULL CHECK(amount_zar_cents >= 0),
 status TEXT NOT NULL CHECK(status IN ('awaiting_proof','proof_submitted','verified','rejected')),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
 development_fixture INTEGER NOT NULL DEFAULT 1 CHECK(development_fixture=1),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX local_simulation_eft_payments_status_idx ON local_simulation_eft_payments(status,updated_at DESC);
CREATE TRIGGER local_simulation_eft_payments_transition BEFORE UPDATE ON local_simulation_eft_payments
WHEN NOT (
  NEW.id=OLD.id AND NEW.order_id=OLD.order_id AND NEW.identity_id=OLD.identity_id AND NEW.branch_id=OLD.branch_id
  AND NEW.payment_reference=OLD.payment_reference AND NEW.amount_zar_cents=OLD.amount_zar_cents AND NEW.created_at=OLD.created_at
  AND NEW.version=OLD.version+1
  AND ((OLD.status='awaiting_proof' AND NEW.status='proof_submitted')
    OR (OLD.status='rejected' AND NEW.status='proof_submitted')
    OR (OLD.status='proof_submitted' AND NEW.status IN ('verified','rejected')))
)
BEGIN SELECT RAISE(ABORT,'invalid simulated EFT payment transition'); END;
CREATE TRIGGER local_simulation_eft_payments_no_delete BEFORE DELETE ON local_simulation_eft_payments BEGIN SELECT RAISE(ABORT,'simulated EFT payments are append-only'); END;

-- Synthetic proof-of-payment files. Bytes live in the ignored .local directory;
-- only an opaque storage key is stored. No original filename is kept.
CREATE TABLE local_simulation_payment_proofs(
 id TEXT PRIMARY KEY NOT NULL,
 payment_id TEXT NOT NULL REFERENCES local_simulation_eft_payments(id) ON DELETE RESTRICT,
 uploader_identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE RESTRICT,
 storage_key TEXT NOT NULL UNIQUE,
 media_type TEXT NOT NULL CHECK(media_type IN ('application/pdf','image/jpeg','image/png','image/webp')),
 byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 1 AND 5242880),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64),
 uploaded_at TEXT NOT NULL
);
CREATE INDEX local_simulation_payment_proofs_payment_idx ON local_simulation_payment_proofs(payment_id,uploaded_at DESC);
CREATE TRIGGER local_simulation_payment_proofs_no_update BEFORE UPDATE ON local_simulation_payment_proofs BEGIN SELECT RAISE(ABORT,'payment proofs are immutable'); END;
CREATE TRIGGER local_simulation_payment_proofs_no_delete BEFORE DELETE ON local_simulation_payment_proofs BEGIN SELECT RAISE(ABORT,'payment proofs are append-only'); END;

-- Append-only reviewer decisions. A rejection must carry a reason.
CREATE TABLE local_simulation_payment_reviews(
 id TEXT PRIMARY KEY NOT NULL,
 payment_id TEXT NOT NULL REFERENCES local_simulation_eft_payments(id) ON DELETE RESTRICT,
 proof_id TEXT NOT NULL REFERENCES local_simulation_payment_proofs(id) ON DELETE RESTRICT,
 reviewer_identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE RESTRICT,
 decision TEXT NOT NULL CHECK(decision IN ('verified','rejected')),
 reason TEXT NOT NULL CHECK(length(reason) <= 500 AND (decision='verified' OR length(trim(reason)) >= 3)),
 decided_at TEXT NOT NULL,
 UNIQUE(proof_id)
);
CREATE INDEX local_simulation_payment_reviews_payment_idx ON local_simulation_payment_reviews(payment_id,decided_at DESC);
CREATE TRIGGER local_simulation_payment_reviews_no_update BEFORE UPDATE ON local_simulation_payment_reviews BEGIN SELECT RAISE(ABORT,'payment reviews are immutable'); END;
CREATE TRIGGER local_simulation_payment_reviews_no_delete BEFORE DELETE ON local_simulation_payment_reviews BEGIN SELECT RAISE(ABORT,'payment reviews are append-only'); END;
CREATE TRIGGER local_simulation_payment_reviews_no_self_review BEFORE INSERT ON local_simulation_payment_reviews
WHEN NEW.reviewer_identity_id=(SELECT identity_id FROM local_simulation_eft_payments WHERE id=NEW.payment_id)
BEGIN SELECT RAISE(ABORT,'reviewers cannot review their own simulated payment'); END;
