-- First-party measurement events (owner-accounts.md, analytics): the kit's
-- SiteEvents watcher posts to /api/_site/events and this table keeps them.
-- New schema: sid is part of the table from the start.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
