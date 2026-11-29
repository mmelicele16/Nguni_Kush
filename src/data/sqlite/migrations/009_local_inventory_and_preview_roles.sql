INSERT INTO access_permissions(id,description) VALUES
  ('inventory.read','Read local neutral merchandise inventory'),
  ('inventory.manage','Manage local neutral merchandise inventory');

INSERT INTO access_roles(id,name,description,provisional,system_role,created_at) VALUES
  ('customer-preview','Customer preview','No management permissions; local customer-facing preview only',1,0,CURRENT_TIMESTAMP);

INSERT INTO role_permissions(role_id,permission_id) VALUES
  ('system-administrator','inventory.read'),('system-administrator','inventory.manage'),
  ('head-office-administrator','inventory.read'),('head-office-administrator','inventory.manage'),
  ('head-office-reviewer','inventory.read'),('read-only-auditor','inventory.read'),
  ('branch-manager','inventory.read'),('branch-manager','inventory.manage'),
  ('branch-operator','inventory.read'),('branch-operator','inventory.manage');

CREATE TABLE local_inventory_items(
  id TEXT PRIMARY KEY NOT NULL,
  reference TEXT NOT NULL UNIQUE COLLATE NOCASE,
  label TEXT NOT NULL,
  development_fixture INTEGER NOT NULL DEFAULT 1 CHECK(development_fixture=1),
  created_at TEXT NOT NULL
);

CREATE TABLE local_branch_inventory(
  item_id TEXT NOT NULL REFERENCES local_inventory_items(id) ON DELETE RESTRICT,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  on_hand INTEGER NOT NULL DEFAULT 0 CHECK(on_hand >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 0 CHECK(low_stock_threshold >= 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(item_id,branch_id)
);

CREATE TABLE local_inventory_movements(
  id TEXT PRIMARY KEY NOT NULL,
  item_id TEXT NOT NULL REFERENCES local_inventory_items(id) ON DELETE RESTRICT,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK(kind IN ('receipt','adjustment','count_reconciliation')),
  delta INTEGER NOT NULL CHECK(delta <> 0),
  reason TEXT NOT NULL CHECK(length(reason) BETWEEN 3 AND 240),
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  occurred_at TEXT NOT NULL
);
CREATE INDEX local_inventory_movements_branch_time_idx ON local_inventory_movements(branch_id,occurred_at DESC);
CREATE TRIGGER local_inventory_movements_no_update BEFORE UPDATE ON local_inventory_movements BEGIN SELECT RAISE(ABORT,'inventory movements are append-only'); END;
CREATE TRIGGER local_inventory_movements_no_delete BEFORE DELETE ON local_inventory_movements BEGIN SELECT RAISE(ABORT,'inventory movements are append-only'); END;

INSERT INTO local_inventory_items(id,reference,label,created_at) VALUES
  ('demo-merch-cap','DEMO-MERCH-001','Neutral canvas cap · synthetic test item',CURRENT_TIMESTAMP),
  ('demo-merch-tote','DEMO-MERCH-002','Plain cotton tote · synthetic test item',CURRENT_TIMESTAMP),
  ('demo-merch-bottle','DEMO-MERCH-003','Reusable bottle · synthetic test item',CURRENT_TIMESTAMP),
  ('demo-merch-notebook','DEMO-MERCH-004','Blank notebook · synthetic test item',CURRENT_TIMESTAMP),
  ('demo-merch-shirt','DEMO-MERCH-005','Unbranded cotton shirt · synthetic test item',CURRENT_TIMESTAMP);
