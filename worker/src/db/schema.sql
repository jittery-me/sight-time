PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS parents (
 id TEXT PRIMARY KEY, google_id TEXT NOT NULL UNIQUE, email TEXT NOT NULL,
 name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS devices (
 id TEXT PRIMARY KEY, parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
 name TEXT NOT NULL, device_token TEXT UNIQUE, pairing_code TEXT UNIQUE,
 pairing_expires_at INTEGER, paired_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
 uninstall_token TEXT UNIQUE, uninstalled_at TEXT
);
CREATE TABLE IF NOT EXISTS site_limits (
 id TEXT PRIMARY KEY, device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
 domain TEXT NOT NULL, daily_minutes INTEGER NOT NULL CHECK(daily_minutes BETWEEN 1 AND 1440),
 created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')),
 UNIQUE(device_id,domain)
);
CREATE TABLE IF NOT EXISTS usage_records (
 id TEXT PRIMARY KEY, device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
 domain TEXT NOT NULL, date TEXT NOT NULL, minutes REAL NOT NULL CHECK(minutes >= 0 AND minutes <= 1440),
 updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(device_id,domain,date)
);
CREATE TABLE IF NOT EXISTS overrides (
 id TEXT PRIMARY KEY, device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
 domain TEXT NOT NULL, extra_minutes INTEGER NOT NULL CHECK(extra_minutes BETWEEN 1 AND 1440),
 date TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_usage_device_date ON usage_records(device_id,date);
CREATE INDEX IF NOT EXISTS idx_limits_device ON site_limits(device_id);
CREATE INDEX IF NOT EXISTS idx_overrides_device_date ON overrides(device_id,date);
CREATE TABLE IF NOT EXISTS device_sync (
 device_id TEXT PRIMARY KEY REFERENCES devices(id) ON DELETE CASCADE,
 settings_checked_at INTEGER, synced_at INTEGER
);
