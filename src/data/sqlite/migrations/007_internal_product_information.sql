INSERT INTO access_permissions (id, description) VALUES
  ('product-information.read', 'Read internal product information and branch associations'),
  ('product-information.manage', 'Create and manage internal product information'),
  ('product-information.review', 'Review internal product information');

INSERT INTO role_permissions(role_id, permission_id) VALUES
  ('system-administrator','product-information.read'),('system-administrator','product-information.manage'),('system-administrator','product-information.review'),
  ('head-office-administrator','product-information.read'),('head-office-administrator','product-information.manage'),('head-office-administrator','product-information.review'),
  ('head-office-reviewer','product-information.read'),('head-office-reviewer','product-information.review'),
  ('read-only-auditor','product-information.read'),
  ('branch-manager','product-information.read'),('branch-operator','product-information.read');

CREATE TABLE product_information_categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  parent_id TEXT REFERENCES product_information_categories(id) ON DELETE RESTRICT,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK(parent_id IS NULL OR parent_id <> id)
);
CREATE INDEX product_information_categories_parent_idx ON product_information_categories(parent_id, archived_at, name);

CREATE TABLE product_information_attribute_definitions (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  value_type TEXT NOT NULL CHECK(value_type IN ('text','number','boolean','options')),
  required INTEGER NOT NULL CHECK(required IN (0,1)),
  options_json TEXT NOT NULL DEFAULT '[]',
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE product_information_records (
  id TEXT PRIMARY KEY NOT NULL,
  internal_identifier TEXT NOT NULL UNIQUE COLLATE NOCASE,
  reference_code TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_id TEXT REFERENCES product_information_categories(id) ON DELETE RESTRICT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  internal_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('draft','submitted','changes_requested','internally_accepted','rejected','archived')),
  status_before_archive TEXT CHECK(status_before_archive IN ('draft','submitted','changes_requested','internally_accepted','rejected')),
  created_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  assigned_reviewer_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  submitted_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  submitted_at TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT,
  CHECK((status='archived' AND archived_at IS NOT NULL AND status_before_archive IS NOT NULL) OR (status<>'archived' AND archived_at IS NULL AND status_before_archive IS NULL))
);
CREATE INDEX product_information_records_status_idx ON product_information_records(status, updated_at DESC);
CREATE INDEX product_information_records_category_idx ON product_information_records(category_id, status);

CREATE TABLE product_information_attribute_values (
  record_id TEXT NOT NULL REFERENCES product_information_records(id) ON DELETE RESTRICT,
  attribute_id TEXT NOT NULL REFERENCES product_information_attribute_definitions(id) ON DELETE RESTRICT,
  value_json TEXT NOT NULL,
  PRIMARY KEY(record_id, attribute_id)
);
CREATE TABLE product_information_media (
  record_id TEXT NOT NULL REFERENCES product_information_records(id) ON DELETE RESTRICT,
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK(position >= 0),
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
  PRIMARY KEY(record_id, media_id),
  UNIQUE(record_id, position)
);
CREATE UNIQUE INDEX product_information_one_primary_media_idx ON product_information_media(record_id) WHERE is_primary=1;
CREATE TABLE product_information_branch_associations (
  record_id TEXT NOT NULL REFERENCES product_information_records(id) ON DELETE RESTRICT,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  created_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(record_id, branch_id)
);

CREATE TABLE product_information_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL REFERENCES product_information_records(id) ON DELETE RESTRICT,
  version INTEGER NOT NULL,
  action TEXT NOT NULL,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  occurred_at TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  UNIQUE(record_id, version)
);
CREATE TRIGGER product_information_revisions_no_update BEFORE UPDATE ON product_information_revisions BEGIN SELECT RAISE(ABORT, 'product information revisions are append-only'); END;
CREATE TRIGGER product_information_revisions_no_delete BEFORE DELETE ON product_information_revisions BEGIN SELECT RAISE(ABORT, 'product information revisions are append-only'); END;

CREATE TABLE product_information_review_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL REFERENCES product_information_records(id) ON DELETE RESTRICT,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  reviewer_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  occurred_at TEXT NOT NULL
);
CREATE TRIGGER product_information_review_events_no_update BEFORE UPDATE ON product_information_review_events BEGIN SELECT RAISE(ABORT, 'product information review events are append-only'); END;
CREATE TRIGGER product_information_review_events_no_delete BEFORE DELETE ON product_information_review_events BEGIN SELECT RAISE(ABORT, 'product information review events are append-only'); END;
CREATE TRIGGER product_information_branch_records_no_delete BEFORE DELETE ON product_information_records BEGIN SELECT RAISE(ABORT, 'product information records must be archived'); END;
