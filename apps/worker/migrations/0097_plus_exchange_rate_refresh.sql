-- One row per deployment, independent of the provider's publication timestamp.
CREATE TABLE exchange_rate_refresh (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  attempted_at TEXT NOT NULL,
  next_daily_at TEXT,
  unavailable TEXT NOT NULL DEFAULT ''
);
