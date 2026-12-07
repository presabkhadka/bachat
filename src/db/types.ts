import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Driver-agnostic handle: expo-sqlite in the app, better-sqlite3 in unit tests.
 * Both Drizzle drivers are synchronous, so transactions take sync callbacks
 * and queries are run with .all() / .get() / .run().
 */
export type AppDb = BaseSQLiteDatabase<'sync', any, typeof schema>;
