CREATE TABLE local_inventory_count_events(
  id TEXT PRIMARY KEY NOT NULL,
  item_id TEXT NOT NULL REFERENCES local_inventory_items(id) ON DELETE RESTRICT,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  counted_quantity INTEGER NOT NULL CHECK(counted_quantity >= 0),
  system_quantity INTEGER NOT NULL CHECK(system_quantity >= 0),
  discrepancy INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK(length(reason) BETWEEN 3 AND 240),
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  occurred_at TEXT NOT NULL
);
CREATE INDEX local_inventory_count_events_branch_time_idx ON local_inventory_count_events(branch_id,occurred_at DESC);
CREATE TRIGGER local_inventory_count_events_no_update BEFORE UPDATE ON local_inventory_count_events BEGIN SELECT RAISE(ABORT,'inventory count events are append-only'); END;
CREATE TRIGGER local_inventory_count_events_no_delete BEFORE DELETE ON local_inventory_count_events BEGIN SELECT RAISE(ABORT,'inventory count events are append-only'); END;
