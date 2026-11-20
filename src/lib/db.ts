import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = path.join(process.cwd(), "data");
const DEFAULT_DB = path.join(DATA_DIR, "planora.db");

let dbInstance: DatabaseSync | null = null;

export function getDbPath(): string {
  return process.env.PLANORA_DB_PATH?.trim() || DEFAULT_DB;
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath = getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.mkdirSync(path.join(process.cwd(), "public", "uploads"), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY NOT NULL,
      date TEXT NOT NULL,
      subject TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      incomplete_notes TEXT NOT NULL DEFAULT '',
      scan_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scans (
      id TEXT PRIMARY KEY NOT NULL,
      date TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      entry_id TEXT,
      uploaded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_events (
      id TEXT PRIMARY KEY NOT NULL,
      date TEXT NOT NULL,
      category TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_daily_events_date ON daily_events(date, start_time);
    CREATE INDEX IF NOT EXISTS idx_entries_date ON entries(date);
    CREATE INDEX IF NOT EXISTS idx_entries_subject ON entries(subject);
    CREATE INDEX IF NOT EXISTS idx_scans_date ON scans(date);
  `);

  db.exec("BEGIN IMMEDIATE");
  try {
    const columns = db.prepare("PRAGMA table_info(entries)").all();
    if (!columns.some((column) => column.name === "assessment_notes")) {
      db.exec("ALTER TABLE entries ADD COLUMN assessment_notes TEXT NOT NULL DEFAULT ''");
    }
    if (!columns.some((column) => column.name === "assessed")) {
      db.exec("ALTER TABLE entries ADD COLUMN assessed INTEGER NOT NULL DEFAULT 0");
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    db.close();
    throw error;
  }

  dbInstance = db;
  return db;
}

/** Clear all rows. Safe while the Next.js server holds the DB open. */
export function resetDatabase(): void {
  const db = getDb();
  db.exec(`
    DELETE FROM entries;
    DELETE FROM scans;
    DELETE FROM daily_events;
  `);
}
