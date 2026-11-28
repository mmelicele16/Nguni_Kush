CREATE TABLE internal_categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE internal_content_records (
  id TEXT PRIMARY KEY NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('organization', 'branch')),
  branch_id TEXT REFERENCES branches(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category_id TEXT REFERENCES internal_categories(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('draft', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT,
  CHECK ((scope = 'organization' AND branch_id IS NULL) OR (scope = 'branch' AND branch_id IS NOT NULL)),
  CHECK ((status = 'archived' AND archived_at IS NOT NULL) OR (status = 'draft' AND archived_at IS NULL))
);
CREATE INDEX internal_content_scope_idx ON internal_content_records(scope, branch_id, status, updated_at DESC);
CREATE INDEX internal_content_category_idx ON internal_content_records(category_id, status);

CREATE TABLE internal_content_tags (
  record_id TEXT NOT NULL REFERENCES internal_content_records(id) ON DELETE CASCADE,
  tag TEXT NOT NULL COLLATE NOCASE,
  PRIMARY KEY (record_id, tag)
);

CREATE TABLE internal_content_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL REFERENCES internal_content_records(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  review_note TEXT NOT NULL DEFAULT '',
  snapshot_json TEXT NOT NULL,
  UNIQUE (record_id, revision_number)
);
CREATE INDEX internal_content_revisions_idx ON internal_content_revisions(record_id, revision_number DESC);
CREATE TRIGGER internal_content_revisions_no_update BEFORE UPDATE ON internal_content_revisions BEGIN SELECT RAISE(ABORT, 'content revisions are append-only'); END;
CREATE TRIGGER internal_content_revisions_no_delete BEFORE DELETE ON internal_content_revisions BEGIN SELECT RAISE(ABORT, 'content revisions are append-only'); END;

CREATE TABLE media_assets (
  id TEXT PRIMARY KEY NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  width INTEGER NOT NULL CHECK (width > 0 AND width <= 12000),
  height INTEGER NOT NULL CHECK (height > 0 AND height <= 12000),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  scope TEXT NOT NULL CHECK (scope IN ('organization', 'branch')),
  branch_id TEXT REFERENCES branches(id) ON DELETE RESTRICT,
  source_information TEXT NOT NULL DEFAULT '',
  ownership_information TEXT NOT NULL DEFAULT '',
  provenance TEXT NOT NULL CHECK (provenance IN ('original_photograph', 'edited_photograph', 'ai_generated_illustration', 'client_supplied_concept', 'unknown_source')),
  review_status TEXT NOT NULL CHECK (review_status IN ('draft', 'pending_review', 'changes_requested', 'approved_internal', 'rejected', 'archived')),
  status_before_archive TEXT CHECK (status_before_archive IN ('draft', 'pending_review', 'changes_requested', 'approved_internal', 'rejected')),
  review_note TEXT NOT NULL DEFAULT '',
  reviewer TEXT NOT NULL DEFAULT '',
  source_media_id TEXT REFERENCES media_assets(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT,
  CHECK ((scope = 'organization' AND branch_id IS NULL) OR (scope = 'branch' AND branch_id IS NOT NULL)),
  CHECK ((review_status = 'archived' AND archived_at IS NOT NULL AND status_before_archive IS NOT NULL) OR (review_status <> 'archived' AND archived_at IS NULL AND status_before_archive IS NULL)),
  CHECK (source_media_id IS NULL OR source_media_id <> id)
);
CREATE INDEX media_scope_idx ON media_assets(scope, branch_id, review_status, updated_at DESC);
CREATE INDEX media_provenance_idx ON media_assets(provenance, review_status);
CREATE INDEX media_source_idx ON media_assets(source_media_id);

CREATE TABLE media_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  revision_number INTEGER NOT NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  review_note TEXT NOT NULL DEFAULT '',
  snapshot_json TEXT NOT NULL,
  UNIQUE (media_id, revision_number)
);
CREATE INDEX media_revisions_idx ON media_revisions(media_id, revision_number DESC);
CREATE TRIGGER media_revisions_no_update BEFORE UPDATE ON media_revisions BEGIN SELECT RAISE(ABORT, 'media revisions are append-only'); END;
CREATE TRIGGER media_revisions_no_delete BEFORE DELETE ON media_revisions BEGIN SELECT RAISE(ABORT, 'media revisions are append-only'); END;
