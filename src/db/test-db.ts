// Test-only helper: an in-memory SQLite DB with the real migrations applied.
import path from 'node:path';

import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

import * as schema from './schema';
import { seedDefaults } from './seed';
import type { AppDb } from './types';

export function createTestDb(): AppDb {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.resolve(__dirname, '../../drizzle') });
  seedDefaults(db, 0);
  return db;
}

/** Deterministic ids and clock for assertions. */
export function testDeps(allowedSender = 'NABIL_ALERT') {
  let id = 0;
  let clock = 1_000;
  return {
    allowedSender,
    newId: () => `id-${++id}`,
    now: () => clock++,
  };
}
