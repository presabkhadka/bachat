import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import migrations from '../../drizzle/migrations';
import { db } from './client';
import { seedDefaults } from './seed';

let ready: Promise<void> | null = null;

/**
 * Migrate + first-run seed, once per JS runtime. Used by the UI gate and by
 * the headless SMS task (which can run before the app was ever opened).
 */
export function ensureDatabase(): Promise<void> {
  ready ??= migrate(db, migrations)
    .then(() => seedDefaults(db, Date.now()))
    .catch((e: unknown) => {
      ready = null; // allow a retry
      throw e;
    });
  return ready;
}
