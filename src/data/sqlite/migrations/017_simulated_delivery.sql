-- Step 6b (local simulation only): simulated delivery or collection for paid test
-- orders. No courier, address, dispatch, stock movement or fulfilment record is
-- created; the regulated fulfilment gate stays off and regulated items cannot be
-- ordered at all. Statuses are advanced by head-office users to demonstrate the
-- journey.

INSERT INTO access_permissions(id,description) VALUES
 ('simulation.delivery.manage','Advance the simulated delivery status of local test orders');
INSERT INTO role_permissions(role_id,permission_id) VALUES
 ('head-office-administrator','simulation.delivery.manage'),
 ('head-office-reviewer','simulation.delivery.manage');

-- One simulated delivery per paid (or awaiting-transfer) test order. Mutable only
-- through the transition trigger below; every change is versioned.
CREATE TABLE local_simulation_deliveries(
 id TEXT PRIMARY KEY NOT NULL,
 order_id TEXT NOT NULL UNIQUE REFERENCES local_simulation_orders(id) ON DELETE RESTRICT,
 identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE RESTRICT,
 branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
 method TEXT NOT NULL CHECK(method IN ('courier','collection')),
 status TEXT NOT NULL CHECK(status IN ('awaiting_payment','preparing','dispatched','out_for_delivery','delivered','delivery_failed','ready_for_collection','collected')),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
 development_fixture INTEGER NOT NULL DEFAULT 1 CHECK(development_fixture=1),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX local_simulation_deliveries_status_idx ON local_simulation_deliveries(status,updated_at DESC);

-- A delivery exists only for an order that is paid (preparing) or awaiting a
-- simulated transfer (awaiting_payment). Failed and cancelled orders get none.
CREATE TRIGGER local_simulation_deliveries_insert_guard BEFORE INSERT ON local_simulation_deliveries
WHEN NOT (
  EXISTS(SELECT 1 FROM local_simulation_orders o WHERE o.id=NEW.order_id AND o.identity_id=NEW.identity_id AND o.branch_id=NEW.branch_id
    AND ((NEW.status='preparing' AND o.payment_outcome='succeeded') OR (NEW.status='awaiting_payment' AND o.payment_outcome='eft_pending')))
  AND NEW.version=1
)
BEGIN SELECT RAISE(ABORT,'a simulated delivery needs a paid or awaiting-transfer test order'); END;

-- Allowed transitions, and nothing moves past awaiting_payment until payment is settled
-- (instant success, or a verified simulated EFT payment).
CREATE TRIGGER local_simulation_deliveries_transition BEFORE UPDATE ON local_simulation_deliveries
WHEN NOT (
  NEW.id=OLD.id AND NEW.order_id=OLD.order_id AND NEW.identity_id=OLD.identity_id AND NEW.branch_id=OLD.branch_id
  AND NEW.method=OLD.method AND NEW.created_at=OLD.created_at AND NEW.version=OLD.version+1
  AND ((OLD.status='awaiting_payment' AND NEW.status='preparing')
    OR (OLD.status='preparing' AND OLD.method='courier' AND NEW.status='dispatched')
    OR (OLD.status='dispatched' AND NEW.status='out_for_delivery')
    OR (OLD.status='out_for_delivery' AND NEW.status IN ('delivered','delivery_failed'))
    OR (OLD.status='delivery_failed' AND NEW.status='out_for_delivery')
    OR (OLD.status='preparing' AND OLD.method='collection' AND NEW.status='ready_for_collection')
    OR (OLD.status='ready_for_collection' AND NEW.status='collected'))
  AND EXISTS(SELECT 1 FROM local_simulation_orders o WHERE o.id=NEW.order_id AND (o.payment_outcome='succeeded'
    OR EXISTS(SELECT 1 FROM local_simulation_eft_payments p WHERE p.order_id=o.id AND p.status='verified')))
)
BEGIN SELECT RAISE(ABORT,'invalid simulated delivery transition'); END;
CREATE TRIGGER local_simulation_deliveries_no_delete BEFORE DELETE ON local_simulation_deliveries BEGIN SELECT RAISE(ABORT,'simulated deliveries are append-only'); END;

-- Append-only history. actor_identity_id is the customer for the creation entry and
-- the head-office user for every later one (including the automatic start on payment).
CREATE TABLE local_simulation_delivery_events(
 id TEXT PRIMARY KEY NOT NULL,
 delivery_id TEXT NOT NULL REFERENCES local_simulation_deliveries(id) ON DELETE RESTRICT,
 from_status TEXT,
 to_status TEXT NOT NULL,
 actor_identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE RESTRICT,
 note TEXT NOT NULL CHECK(length(note) <= 200),
 occurred_at TEXT NOT NULL
);
CREATE INDEX local_simulation_delivery_events_delivery_idx ON local_simulation_delivery_events(delivery_id,occurred_at);
CREATE TRIGGER local_simulation_delivery_events_no_update BEFORE UPDATE ON local_simulation_delivery_events BEGIN SELECT RAISE(ABORT,'delivery events are immutable'); END;
CREATE TRIGGER local_simulation_delivery_events_no_delete BEFORE DELETE ON local_simulation_delivery_events BEGIN SELECT RAISE(ABORT,'delivery events are append-only'); END;

-- Head office cannot advance the delivery of an order it placed itself.
CREATE TRIGGER local_simulation_delivery_events_no_self_advance BEFORE INSERT ON local_simulation_delivery_events
WHEN NEW.from_status IS NOT NULL AND NEW.actor_identity_id=(SELECT identity_id FROM local_simulation_deliveries WHERE id=NEW.delivery_id)
BEGIN SELECT RAISE(ABORT,'you cannot advance the simulated delivery of your own test order'); END;
