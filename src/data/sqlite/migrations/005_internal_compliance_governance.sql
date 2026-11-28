INSERT INTO access_permissions (id, description) VALUES
  ('compliance.manage','Create and edit internal compliance register records'),
  ('compliance.review','Assign and decide internal compliance reviews'),
  ('compliance.audit.read','Read compliance review and evidence history'),
  ('notification.read','Read and update personal in-app notifications');

INSERT INTO role_permissions(role_id, permission_id) VALUES
  ('system-administrator','compliance.manage'),('system-administrator','compliance.review'),('system-administrator','compliance.audit.read'),('system-administrator','notification.read'),
  ('head-office-administrator','compliance.manage'),('head-office-administrator','compliance.review'),('head-office-administrator','compliance.audit.read'),('head-office-administrator','notification.read'),
  ('head-office-reviewer','compliance.review'),('head-office-reviewer','compliance.audit.read'),('head-office-reviewer','notification.read'),
  ('branch-manager','compliance.read'),('branch-manager','compliance.manage'),('branch-manager','compliance.audit.read'),('branch-manager','notification.read'),
  ('branch-operator','notification.read'),
  ('read-only-auditor','compliance.audit.read'),('read-only-auditor','notification.read');

CREATE TABLE compliance_categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  archived_at TEXT,
  created_by TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE compliance_records (
  id TEXT PRIMARY KEY NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('organization','branch')),
  branch_id TEXT REFERENCES branches(id) ON DELETE RESTRICT,
  category_id TEXT REFERENCES compliance_categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  requirement_description TEXT NOT NULL DEFAULT '',
  responsible_staff_id TEXT REFERENCES staff_members(id) ON DELETE SET NULL,
  issuing_authority TEXT NOT NULL DEFAULT '',
  reference_identifier TEXT NOT NULL DEFAULT '',
  issue_date TEXT NOT NULL DEFAULT '',
  expiry_date TEXT NOT NULL DEFAULT '',
  review_date TEXT NOT NULL DEFAULT '',
  internal_notes TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','submitted','under_review','changes_requested','internally_accepted','rejected','withdrawn','archived')),
  state_before_archive TEXT CHECK (state_before_archive IN ('draft','submitted','under_review','changes_requested','internally_accepted','rejected','withdrawn')),
  created_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  submitted_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  assigned_reviewer_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  submitted_at TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT,
  CHECK ((scope='organization' AND branch_id IS NULL) OR (scope='branch' AND branch_id IS NOT NULL))
);
CREATE INDEX compliance_records_scope_state_idx ON compliance_records(scope,branch_id,state,updated_at DESC);
CREATE INDEX compliance_records_category_idx ON compliance_records(category_id);

CREATE TABLE compliance_record_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL REFERENCES compliance_records(id) ON DELETE RESTRICT,
  version INTEGER NOT NULL,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  UNIQUE(record_id,version)
);
CREATE TRIGGER compliance_revisions_no_update BEFORE UPDATE ON compliance_record_revisions BEGIN SELECT RAISE(ABORT,'compliance revisions are append-only'); END;
CREATE TRIGGER compliance_revisions_no_delete BEFORE DELETE ON compliance_record_revisions BEGIN SELECT RAISE(ABORT,'compliance revisions are append-only'); END;

CREATE TABLE compliance_review_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL REFERENCES compliance_records(id) ON DELETE RESTRICT,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  from_state TEXT NOT NULL,
  to_state TEXT NOT NULL,
  reviewer_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  reason TEXT NOT NULL DEFAULT '',
  occurred_at TEXT NOT NULL
);
CREATE INDEX compliance_review_events_record_idx ON compliance_review_events(record_id,id DESC);
CREATE TRIGGER compliance_review_events_no_update BEFORE UPDATE ON compliance_review_events BEGIN SELECT RAISE(ABORT,'compliance review events are append-only'); END;
CREATE TRIGGER compliance_review_events_no_delete BEFORE DELETE ON compliance_review_events BEGIN SELECT RAISE(ABORT,'compliance review events are append-only'); END;

CREATE TABLE compliance_evidence (
  id TEXT PRIMARY KEY NOT NULL,
  record_id TEXT NOT NULL REFERENCES compliance_records(id) ON DELETE RESTRICT,
  version INTEGER NOT NULL,
  original_filename TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK(media_type IN ('application/pdf','image/jpeg','image/png','image/webp')),
  byte_size INTEGER NOT NULL CHECK(byte_size > 0),
  storage_key TEXT NOT NULL UNIQUE,
  source_information TEXT NOT NULL DEFAULT '',
  uploaded_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  supersedes_evidence_id TEXT REFERENCES compliance_evidence(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  UNIQUE(record_id,version)
);
CREATE INDEX compliance_evidence_record_idx ON compliance_evidence(record_id,version DESC);
CREATE TRIGGER compliance_evidence_no_update BEFORE UPDATE ON compliance_evidence BEGIN SELECT RAISE(ABORT,'compliance evidence versions are immutable'); END;
CREATE TRIGGER compliance_evidence_no_delete BEFORE DELETE ON compliance_evidence BEGIN SELECT RAISE(ABORT,'compliance evidence versions are immutable'); END;

CREATE TABLE compliance_evidence_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  evidence_id TEXT NOT NULL REFERENCES compliance_evidence(id) ON DELETE RESTRICT,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK(action IN ('uploaded','replaced','withdrawn','review_note')),
  note TEXT NOT NULL DEFAULT '',
  occurred_at TEXT NOT NULL
);
CREATE TRIGGER compliance_evidence_events_no_update BEFORE UPDATE ON compliance_evidence_events BEGIN SELECT RAISE(ABORT,'evidence events are append-only'); END;
CREATE TRIGGER compliance_evidence_events_no_delete BEFORE DELETE ON compliance_evidence_events BEGIN SELECT RAISE(ABORT,'evidence events are append-only'); END;

CREATE TABLE compliance_notifications (
  id TEXT PRIMARY KEY NOT NULL,
  recipient_identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE CASCADE,
  record_id TEXT NOT NULL REFERENCES compliance_records(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  dedupe_key TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT,
  UNIQUE(recipient_identity_id,dedupe_key)
);
CREATE INDEX compliance_notifications_recipient_idx ON compliance_notifications(recipient_identity_id,read_at,created_at DESC);

CREATE TABLE compliance_audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL REFERENCES compliance_records(id) ON DELETE RESTRICT,
  branch_id TEXT REFERENCES branches(id) ON DELETE RESTRICT,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL
);
CREATE INDEX compliance_audit_record_idx ON compliance_audit_events(record_id,id DESC);
CREATE TRIGGER compliance_audit_no_update BEFORE UPDATE ON compliance_audit_events BEGIN SELECT RAISE(ABORT,'compliance audit events are append-only'); END;
CREATE TRIGGER compliance_audit_no_delete BEFORE DELETE ON compliance_audit_events BEGIN SELECT RAISE(ABORT,'compliance audit events are append-only'); END;
