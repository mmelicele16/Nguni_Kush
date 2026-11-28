CREATE TABLE staff_members (
  id TEXT PRIMARY KEY NOT NULL,
  staff_identifier TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  job_title TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'archived')),
  status_before_archive TEXT CHECK (status_before_archive IN ('active', 'inactive')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
CREATE TABLE local_identities (
  id TEXT PRIMARY KEY NOT NULL,
  staff_id TEXT UNIQUE REFERENCES staff_members(id) ON DELETE RESTRICT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_parameters TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'disabled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE access_roles (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  provisional INTEGER NOT NULL DEFAULT 1 CHECK (provisional IN (0, 1)),
  system_role INTEGER NOT NULL DEFAULT 0 CHECK (system_role IN (0, 1)),
  created_at TEXT NOT NULL
);
CREATE TABLE access_permissions (
  id TEXT PRIMARY KEY NOT NULL,
  description TEXT NOT NULL
);
CREATE TABLE role_permissions (
  role_id TEXT NOT NULL REFERENCES access_roles(id) ON DELETE CASCADE,
  permission_id TEXT NOT NULL REFERENCES access_permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);
CREATE TABLE identity_role_assignments (
  identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES access_roles(id) ON DELETE RESTRICT,
  assigned_by TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  assigned_at TEXT NOT NULL,
  PRIMARY KEY (identity_id, role_id)
);
CREATE TABLE branch_memberships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id TEXT NOT NULL REFERENCES staff_members(id) ON DELETE RESTRICT,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  assigned_by TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  assigned_at TEXT NOT NULL,
  revoked_at TEXT,
  UNIQUE (staff_id, branch_id, assigned_at)
);
CREATE TABLE local_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  identity_id TEXT NOT NULL REFERENCES local_identities(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);
CREATE INDEX local_sessions_identity_idx ON local_sessions(identity_id);
CREATE TABLE access_audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  subject_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  staff_id TEXT REFERENCES staff_members(id) ON DELETE SET NULL,
  branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX access_audit_events_time_idx ON access_audit_events(id DESC);
CREATE TRIGGER access_audit_no_update BEFORE UPDATE ON access_audit_events BEGIN SELECT RAISE(ABORT, 'access audit events are append-only'); END;
CREATE TRIGGER access_audit_no_delete BEFORE DELETE ON access_audit_events BEGIN SELECT RAISE(ABORT, 'access audit events are append-only'); END;

INSERT INTO access_permissions (id, description) VALUES
('organization.read','Read organisation settings'), ('organization.manage','Edit organisation settings'),
('branch.read','Read branch details'), ('branch.manage','Edit branch details'),
('staff.read','Read staff profiles'), ('staff.manage','Create and edit staff profiles'),
('roles.read','Read roles and permission matrix'), ('roles.manage','Manage role assignments'),
('content.read','Read internal content'), ('content.manage','Manage internal content'),
('media.read','Read internal media'), ('media.manage','Manage internal media'),
('media.review','Review internal media'), ('visual-studio.use','Use internal Visual Studio'),
('activity.read','Read activity history'), ('audit.read','Read audit history'),
('compliance.read','Read compliance records'), ('reporting.read','Read reporting workspace');

INSERT INTO access_roles (id,name,description,provisional,system_role,created_at) VALUES
('system-administrator','System administrator','Local bootstrap and access administration',1,1,CURRENT_TIMESTAMP),
('head-office-administrator','Head-office administrator','Provisional organisation administration role',1,0,CURRENT_TIMESTAMP),
('head-office-reviewer','Head-office reviewer','Provisional review role',1,0,CURRENT_TIMESTAMP),
('branch-manager','Branch manager','Provisional assigned-branch management role',1,0,CURRENT_TIMESTAMP),
('branch-operator','Branch operator','Provisional assigned-branch operations role',1,0,CURRENT_TIMESTAMP),
('read-only-auditor','Read-only auditor','Provisional audit and reporting role',1,0,CURRENT_TIMESTAMP);

INSERT INTO role_permissions (role_id, permission_id)
SELECT 'system-administrator', id FROM access_permissions;
INSERT INTO role_permissions (role_id, permission_id) VALUES
('head-office-administrator','organization.read'),('head-office-administrator','organization.manage'),('head-office-administrator','branch.read'),('head-office-administrator','branch.manage'),('head-office-administrator','staff.read'),('head-office-administrator','staff.manage'),('head-office-administrator','roles.read'),('head-office-administrator','roles.manage'),('head-office-administrator','content.read'),('head-office-administrator','content.manage'),('head-office-administrator','media.read'),('head-office-administrator','media.manage'),('head-office-administrator','media.review'),('head-office-administrator','visual-studio.use'),('head-office-administrator','activity.read'),('head-office-administrator','audit.read'),('head-office-administrator','compliance.read'),('head-office-administrator','reporting.read'),
('head-office-reviewer','branch.read'),('head-office-reviewer','staff.read'),('head-office-reviewer','roles.read'),('head-office-reviewer','content.read'),('head-office-reviewer','media.read'),('head-office-reviewer','media.review'),('head-office-reviewer','visual-studio.use'),('head-office-reviewer','activity.read'),('head-office-reviewer','audit.read'),('head-office-reviewer','compliance.read'),('head-office-reviewer','reporting.read'),
('branch-manager','branch.read'),('branch-manager','branch.manage'),('branch-manager','staff.read'),('branch-manager','staff.manage'),('branch-manager','content.read'),('branch-manager','content.manage'),('branch-manager','media.read'),('branch-manager','media.manage'),('branch-manager','activity.read'),
('branch-operator','branch.read'),('branch-operator','staff.read'),('branch-operator','content.read'),('branch-operator','media.read'),('branch-operator','activity.read'),
('read-only-auditor','organization.read'),('read-only-auditor','branch.read'),('read-only-auditor','staff.read'),('read-only-auditor','roles.read'),('read-only-auditor','activity.read'),('read-only-auditor','audit.read'),('read-only-auditor','compliance.read'),('read-only-auditor','reporting.read');
