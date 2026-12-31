CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL DEFAULT 0,          -- last number given to a write
  tz INTEGER NOT NULL DEFAULT 480,         -- minutes east of UTC, sent by the phone; Ulaanbaatar until then
  lock TEXT,                               -- last widget answer, reused until a write or a new day
  created INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS tokens (
  hash TEXT PRIMARY KEY,                   -- SHA-256 hex; the token itself is never stored
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('app', 'ingest', 'widget')),
  created INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS tokens_user ON tokens (user_id, scope);

CREATE TABLE IF NOT EXISTS records (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  value TEXT,                              -- JSON, NULL = deleted
  at INTEGER NOT NULL,
  hand INTEGER NOT NULL,                   -- 1 typed by hand, 0 imported from Health or a CSV
  seq INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind, id)
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS records_seq ON records (user_id, seq);
