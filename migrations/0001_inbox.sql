-- One atomic record per demo. No contacts, chat transcripts or voice files.
CREATE TABLE IF NOT EXISTS demos (
  sid TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  updated_ms INTEGER NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS demos_updated ON demos(updated_ms);
CREATE TABLE IF NOT EXISTS limits (
  bucket TEXT PRIMARY KEY,
  counter INTEGER NOT NULL,
  expires_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS limits_expiry ON limits(expires_ms);
