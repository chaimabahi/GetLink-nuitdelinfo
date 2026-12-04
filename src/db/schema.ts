export const OFFLINE_PACK_VERSION = 2;

export const CREATE_TABLES_SQL = `
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY NOT NULL,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  question_fr TEXT NOT NULL,
  question_en TEXT NOT NULL,
  options_fr TEXT NOT NULL,
  options_en TEXT NOT NULL,
  correct_index INTEGER NOT NULL,
  explanation_fr TEXT NOT NULL,
  explanation_en TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS family_activities (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_fr TEXT NOT NULL,
  description_en TEXT NOT NULL,
  clue_fr TEXT NOT NULL,
  clue_en TEXT NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 45,
  points INTEGER NOT NULL DEFAULT 20,
  min_age INTEGER NOT NULL DEFAULT 5
);

CREATE TABLE IF NOT EXISTS tunnel_facts (
  id TEXT PRIMARY KEY NOT NULL,
  km_marker REAL NOT NULL,
  depth_m INTEGER NOT NULL,
  title_fr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  body_fr TEXT NOT NULL,
  body_en TEXT NOT NULL,
  icon TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS game_scores (
  id TEXT PRIMARY KEY NOT NULL,
  game_type TEXT NOT NULL,
  player_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  metadata TEXT NOT NULL DEFAULT '{}',
  played_at TEXT NOT NULL,
  synced INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS activity_progress (
  activity_id TEXT PRIMARY KEY NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  synced INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sync_queue (
  id TEXT PRIMARY KEY NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  synced_at TEXT
);
`;
