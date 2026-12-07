INSERT INTO access_permissions(id, description) VALUES
  ('hero-carousel.read', 'Read local hero carousel and review state'),
  ('hero-carousel.manage', 'Create and maintain local hero carousel slides'),
  ('hero-carousel.review', 'Review submitted local hero carousel slides'),
  ('hero-carousel.publish', 'Authorize informational carousel slides for public display');

INSERT INTO role_permissions(role_id, permission_id) VALUES
  ('head-office-administrator', 'hero-carousel.read'),
  ('head-office-administrator', 'hero-carousel.manage'),
  ('head-office-administrator', 'hero-carousel.publish'),
  ('head-office-reviewer', 'hero-carousel.read'),
  ('head-office-reviewer', 'hero-carousel.review'),
  ('read-only-auditor', 'hero-carousel.read');

CREATE TABLE hero_carousel_slides (
  id TEXT PRIMARY KEY NOT NULL,
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 2 AND 100),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 320),
  destination TEXT NOT NULL CHECK(destination IN ('none','branches','about','contact','faq')),
  position INTEGER NOT NULL CHECK(position >= 0),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  development_fixture INTEGER NOT NULL DEFAULT 0 CHECK(development_fixture IN (0,1)),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_review','changes_requested','approved_internal','rejected','archived')),
  status_before_archive TEXT CHECK(status_before_archive IN ('draft','pending_review','changes_requested','approved_internal','rejected')),
  assigned_reviewer_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  created_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  submitted_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  reviewed_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  published_by_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  review_note TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((status = 'archived' AND archived_at IS NOT NULL AND status_before_archive IS NOT NULL AND enabled = 0 AND published_at IS NULL) OR (status <> 'archived' AND archived_at IS NULL AND status_before_archive IS NULL)),
  CHECK (enabled = 0 OR (status = 'approved_internal' AND published_at IS NOT NULL))
);
CREATE INDEX hero_carousel_public_idx ON hero_carousel_slides(enabled, position) WHERE status='approved_internal' AND published_at IS NOT NULL AND archived_at IS NULL;
CREATE INDEX hero_carousel_review_idx ON hero_carousel_slides(status, updated_at DESC);

CREATE TABLE hero_carousel_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slide_id TEXT NOT NULL REFERENCES hero_carousel_slides(id) ON DELETE RESTRICT,
  revision_number INTEGER NOT NULL,
  action TEXT NOT NULL,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  occurred_at TEXT NOT NULL,
  details_json TEXT NOT NULL,
  UNIQUE(slide_id, revision_number)
);
CREATE TRIGGER hero_carousel_revisions_no_update BEFORE UPDATE ON hero_carousel_revisions BEGIN SELECT RAISE(ABORT, 'carousel revisions are append-only'); END;
CREATE TRIGGER hero_carousel_revisions_no_delete BEFORE DELETE ON hero_carousel_revisions BEGIN SELECT RAISE(ABORT, 'carousel revisions are append-only'); END;

CREATE TABLE hero_carousel_review_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slide_id TEXT NOT NULL REFERENCES hero_carousel_slides(id) ON DELETE RESTRICT,
  actor_identity_id TEXT REFERENCES local_identities(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  occurred_at TEXT NOT NULL
);
CREATE TRIGGER hero_carousel_review_events_no_update BEFORE UPDATE ON hero_carousel_review_events BEGIN SELECT RAISE(ABORT, 'carousel review events are append-only'); END;
CREATE TRIGGER hero_carousel_review_events_no_delete BEFORE DELETE ON hero_carousel_review_events BEGIN SELECT RAISE(ABORT, 'carousel review events are append-only'); END;
