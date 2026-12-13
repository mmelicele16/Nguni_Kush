-- Byte storage for hosts without a persistent disk (for example Vercel).
-- Holds uploaded media images, compliance evidence and simulated proofs of
-- payment when the application is configured for database file storage. Rows
-- are only readable through the authorised application APIs; the table is never
-- exposed statically. Local development keeps using the filesystem backend.
CREATE TABLE IF NOT EXISTS stored_files (
  namespace TEXT NOT NULL CHECK (namespace IN ('media', 'compliance-evidence', 'payment-proofs')),
  storage_key TEXT NOT NULL CHECK (length(storage_key) BETWEEN 5 AND 120),
  content BLOB NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
  created_at TEXT NOT NULL,
  PRIMARY KEY (namespace, storage_key)
) WITHOUT ROWID;
