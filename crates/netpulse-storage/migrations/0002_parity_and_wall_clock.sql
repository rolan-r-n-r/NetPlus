-- Additive SQLite schema migration 0002: preserve distinct mono/wall clocks,
-- flow loss_indicators, and add indexes for category/session queries.
-- Strictly non-destructive: all new columns are nullable/defaulted so prior
-- binaries and existing rows remain safe.

ALTER TABLE flows ADD COLUMN first_ts_wall INTEGER;
ALTER TABLE flows ADD COLUMN last_ts_mono INTEGER;
ALTER TABLE flows ADD COLUMN loss_indicators INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_findings_category ON findings(category);
CREATE INDEX IF NOT EXISTS idx_sessions_start_ts ON sessions(start_ts);
