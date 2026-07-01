export const SCHEMA_VERSION = 1

export const MIGRATION_001 = `
CREATE TABLE IF NOT EXISTS project (
  id TEXT PRIMARY KEY,
  schema_version INTEGER NOT NULL,
  title TEXT NOT NULL,
  format TEXT NOT NULL,
  timeline_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  lifecycle_json TEXT NOT NULL,
  background_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  kind TEXT NOT NULL,
  start_time_json TEXT NOT NULL,
  end_time_json TEXT,
  place_ids_json TEXT,
  participant_ids_json TEXT,
  impacts_json TEXT
);

CREATE TABLE IF NOT EXISTS bond_arcs (
  id TEXT PRIMARY KEY,
  from_id TEXT NOT NULL,
  to_id TEXT NOT NULL,
  initial_attributes_json TEXT NOT NULL,
  transitions_json TEXT NOT NULL,
  note_template TEXT
);

CREATE TABLE IF NOT EXISTS narrative_blocks (
  id TEXT PRIMARY KEY,
  parent_id TEXT,
  type TEXT NOT NULL,
  title TEXT,
  sort_order INTEGER NOT NULL,
  time_anchor_json TEXT,
  entity_refs_json TEXT,
  content TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dismissals (
  block_id TEXT NOT NULL,
  note_key TEXT NOT NULL,
  PRIMARY KEY (block_id, note_key)
);

CREATE INDEX IF NOT EXISTS idx_blocks_parent ON narrative_blocks(parent_id);
CREATE INDEX IF NOT EXISTS idx_blocks_sort ON narrative_blocks(sort_order);
CREATE INDEX IF NOT EXISTS idx_bonds_from ON bond_arcs(from_id);
CREATE INDEX IF NOT EXISTS idx_bonds_to ON bond_arcs(to_id);
`
