import { DatabaseSync } from 'node:sqlite';
import { seedWorkspace } from './seed.js';

let db: DatabaseSync | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, company TEXT NOT NULL, checking_cents INTEGER NOT NULL,
  treasury_cents INTEGER NOT NULL, cashback_cents INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, nickname TEXT NOT NULL, holder TEXT NOT NULL,
  last4 TEXT NOT NULL, color TEXT NOT NULL, limit_cents INTEGER NOT NULL, period TEXT NOT NULL, spent_cents INTEGER NOT NULL DEFAULT 0,
  merchant_lock TEXT, category_locks TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS transactions (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, card_id TEXT, kind TEXT NOT NULL,
  merchant TEXT NOT NULL, category TEXT, amount_cents INTEGER NOT NULL, status TEXT NOT NULL, reason TEXT NOT NULL,
  cashback_cents INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tx_ws_time ON transactions (workspace_id, created_at DESC);
`;

/** SQLite lives in /tmp (the only writable path on Vercel); OBLIQUE_DB overrides it (tests use :memory:). */
export function getDb(): DatabaseSync {
  if (db) return db;
  db = new DatabaseSync(process.env.OBLIQUE_DB || '/tmp/oblique.sqlite');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  return db;
}

/** Each visitor gets an isolated demo workspace (id kept in their browser), seeded on first use. */
export function ensureWorkspace(id: string): void {
  const d = getDb();
  const row = d.prepare('SELECT id FROM workspaces WHERE id = ?').get(id);
  if (!row) seedWorkspace(d, id);
}
