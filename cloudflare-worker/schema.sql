-- Hawary Accounting D1 schema
-- The ledger is stored as JSON to preserve the existing application's full data model.
CREATE TABLE IF NOT EXISTS account_books (
  uid TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  data_json TEXT NOT NULL CHECK (json_valid(data_json)),
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_books_email ON account_books(email);
CREATE TABLE IF NOT EXISTS migration_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  target_uid TEXT,
  status TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);