-- Harmony Generator: session-backed plans, orders and contact messages.
-- shipsite_sessions / shipsite_users are created by the platform auth kit
-- (lib/shipsite-auth.mjs) on first Google sign-in; everything the site's own
-- Worker reads or writes lives here.

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_sub TEXT,
  user_email TEXT,
  tier TEXT NOT NULL,
  period TEXT NOT NULL,
  amount_usd REAL,
  currency TEXT,
  provider TEXT,
  provider_order_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_provider_order ON orders (provider_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_email, status);

CREATE TABLE IF NOT EXISTS plans (
  user_key TEXT PRIMARY KEY,
  user_sub TEXT,
  email TEXT,
  tier TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  period TEXT,
  current_period_end_ms INTEGER,
  provider TEXT,
  updated_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  topic TEXT,
  message TEXT NOT NULL,
  ip TEXT,
  created_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_ip_time ON shipsite_contact_messages (ip, created_at_ms);
