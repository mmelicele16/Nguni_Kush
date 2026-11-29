ALTER TABLE media_assets ADD COLUMN content_sha256 TEXT;
ALTER TABLE media_assets ADD COLUMN has_transparency INTEGER NOT NULL DEFAULT 0 CHECK(has_transparency IN (0,1));
ALTER TABLE media_assets ADD COLUMN transformation_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE media_assets ADD COLUMN assigned_reviewer_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL;
ALTER TABLE media_assets ADD COLUMN submitted_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL;
CREATE INDEX media_content_hash_idx ON media_assets(content_sha256) WHERE content_sha256 IS NOT NULL;

CREATE TABLE media_collections (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  archived_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE media_collection_items (
  collection_id TEXT NOT NULL REFERENCES media_collections(id) ON DELETE RESTRICT,
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  PRIMARY KEY(collection_id, media_id)
);
CREATE INDEX media_collection_items_media_idx ON media_collection_items(media_id);
INSERT INTO media_collections(id,name,description,created_by,created_at,updated_at)
VALUES('corporate-brand-provisional','Corporate brand materials','Local placeholder collection for permitted corporate identity assets. Client-approved brand standards have not been supplied.','local-system',datetime('now'),datetime('now'));

CREATE TABLE media_quality_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  max_file_bytes INTEGER NOT NULL CHECK(max_file_bytes BETWEEN 1024 AND 10485760),
  max_width INTEGER NOT NULL CHECK(max_width BETWEEN 1 AND 12000),
  max_height INTEGER NOT NULL CHECK(max_height BETWEEN 1 AND 12000),
  max_pixels INTEGER NOT NULL CHECK(max_pixels BETWEEN 1 AND 40000000),
  required_metadata_json TEXT NOT NULL DEFAULT '["title","description","altText","sourceInformation","ownershipInformation"]',
  updated_at TEXT NOT NULL
);
INSERT INTO media_quality_settings(id,max_file_bytes,max_width,max_height,max_pixels,updated_at)
VALUES(1,10485760,12000,12000,40000000,datetime('now'));
CREATE TABLE media_review_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  reviewer_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  occurred_at TEXT NOT NULL
);
CREATE TRIGGER media_review_events_no_update BEFORE UPDATE ON media_review_events BEGIN SELECT RAISE(ABORT, 'media review events are append-only'); END;
CREATE TRIGGER media_review_events_no_delete BEFORE DELETE ON media_review_events BEGIN SELECT RAISE(ABORT, 'media review events are append-only'); END;
