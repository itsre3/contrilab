import Database from 'better-sqlite3'
import { config } from './config.js'

export const db = new Database(config.databasePath)

db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS installations (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_seen_at TEXT,
    revoked_at TEXT
  );

  CREATE TABLE IF NOT EXISTS shares (
    id TEXT PRIMARY KEY,
    installation_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    storage_key TEXT NOT NULL UNIQUE,
    package_version_id TEXT,
    stable_id TEXT,
    title TEXT,
    description TEXT,
    code TEXT,
    department TEXT,
    duration TEXT,
    academic_session TEXT,
    version INTEGER,
    practical_status TEXT,
    file_size INTEGER,
    sha256 TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'revoked')),
    created_at TEXT NOT NULL,
    confirmed_at TEXT,
    revoked_at TEXT,
    FOREIGN KEY (installation_id) REFERENCES installations(id)
  );

  CREATE TABLE IF NOT EXISTS practicals (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    code TEXT,
    department TEXT,
    duration TEXT,
    academic_session TEXT,
    version INTEGER,
    status TEXT,
    origin_installation_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (origin_installation_id) REFERENCES installations(id)
  );

  CREATE TABLE IF NOT EXISTS practical_package_versions (
    id TEXT PRIMARY KEY,
    practical_id TEXT NOT NULL,
    revision INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    storage_key TEXT NOT NULL UNIQUE,
    file_size INTEGER NOT NULL,
    title TEXT,
    status TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (practical_id) REFERENCES practicals(id),
    UNIQUE(practical_id, sha256)
  );

  CREATE INDEX IF NOT EXISTS idx_installations_token_hash
    ON installations(token_hash);
  CREATE INDEX IF NOT EXISTS idx_shares_installation_id
    ON shares(installation_id);
  CREATE INDEX IF NOT EXISTS idx_shares_status
    ON shares(status);
  CREATE INDEX IF NOT EXISTS idx_shares_created_at
    ON shares(created_at);
  CREATE INDEX IF NOT EXISTS idx_practicals_origin
    ON practicals(origin_installation_id);
  CREATE INDEX IF NOT EXISTS idx_package_versions_practical
    ON practical_package_versions(practical_id);
  CREATE INDEX IF NOT EXISTS idx_package_versions_hash
    ON practical_package_versions(sha256);
`)

const existingShareColumns = new Set(db.pragma('table_info(shares)').map((column) => column.name))
const catalogueColumns = [
  ['stable_id', 'TEXT'],
  ['title', 'TEXT'],
  ['description', 'TEXT'],
  ['code', 'TEXT'],
  ['department', 'TEXT'],
  ['duration', 'TEXT'],
  ['academic_session', 'TEXT'],
  ['version', 'INTEGER'],
  ['practical_status', 'TEXT'],
  ['package_version_id', 'TEXT'],
]

for (const [name, type] of catalogueColumns) {
  if (!existingShareColumns.has(name)) db.exec(`ALTER TABLE shares ADD COLUMN ${name} ${type}`)
}
