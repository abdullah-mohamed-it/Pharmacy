import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

declare global {
  var _sqliteDb: DatabaseSync | undefined;
}

export const SQLITE_DB_PATH = process.env['SQLITE_DB_PATH']?.trim()
  ? path.resolve(process.env['SQLITE_DB_PATH'].trim())
  : path.resolve(process.cwd(), 'data', 'artech-pharmacy.sqlite');

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      display_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'member',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pharmacy_workspaces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_key TEXT NOT NULL UNIQUE,
      state_json TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      updated_by_uid TEXT NOT NULL DEFAULT '',
      updated_by_email TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workspace_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id INTEGER NOT NULL REFERENCES pharmacy_workspaces(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      module TEXT NOT NULL DEFAULT 'sync',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_workspace_audit_workspace_created
      ON workspace_audit (workspace_id, created_at DESC);
  `);
}

export function getDatabase(): DatabaseSync {
  if (!globalThis._sqliteDb) {
    mkdirSync(path.dirname(SQLITE_DB_PATH), { recursive: true });
    const db = new DatabaseSync(SQLITE_DB_PATH);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA busy_timeout = 5000;');
    initSchema(db);
    globalThis._sqliteDb = db;
  }
  return globalThis._sqliteDb;
}

export const sqliteDb = getDatabase();

export function ensureDatabaseSchema(): 'ready' {
  initSchema(getDatabase());
  return 'ready';
}

export function closeDatabase(): void {
  if (globalThis._sqliteDb) {
    try {
      globalThis._sqliteDb.close();
    } finally {
      globalThis._sqliteDb = undefined;
    }
  }
}
