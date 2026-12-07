import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';
import type { AppDb } from './types';

/** Single on-device database. Change listener powers useLiveQuery in screens. */
const sqlite = openDatabaseSync('expense-tracker.db', { enableChangeListener: true });
sqlite.execSync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

export const db = drizzle(sqlite, { schema });

// Compile-time check that the expo driver satisfies the shared AppDb type.
export const appDb: AppDb = db;
