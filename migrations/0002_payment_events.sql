CREATE TABLE IF NOT EXISTS shipsite_payment_events (
  event_id TEXT PRIMARY KEY,
  kind TEXT,
  created_at_ms INTEGER NOT NULL
);
