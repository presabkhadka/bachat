import { ensureDatabase } from '@/db/setup';

import { syncSmsInbox } from './use-sms-sync';

/**
 * Headless JS task "SmsDrain", started by the native receiver after it stores
 * a bank SMS. Runs without UI, possibly before the app was ever opened.
 */
export async function smsDrainTask(): Promise<void> {
  await ensureDatabase();
  syncSmsInbox();
}
