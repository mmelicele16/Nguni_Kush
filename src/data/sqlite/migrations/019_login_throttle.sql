-- Sign-in throttling that survives restarts and is shared by every server
-- instance (the earlier in-memory counter was per process, which does not bound
-- guessing on a serverless host). Holds only an opaque request key, never a
-- password or token. Rows are small and expire by timestamp.
CREATE TABLE IF NOT EXISTS login_throttle (
  throttle_key TEXT PRIMARY KEY NOT NULL CHECK (length(throttle_key) BETWEEN 1 AND 300),
  failures INTEGER NOT NULL CHECK (failures >= 0),
  window_started_at INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
