import { randomUUID } from 'expo-crypto';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { db } from '@/db/client';
import { refreshWidget } from '@/widget/refresh';

import SmsInbox from '../../modules/sms-inbox';

import { drainInbox } from './drain';

/** Drain the native inbox and refresh the widget. Safe to call repeatedly (idempotent). */
export function syncSmsInbox(): void {
  if (!SmsInbox) return; // native module missing (Expo Go / stale build)
  try {
    drainInbox(db, SmsInbox, { newId: randomUUID, now: Date.now });
    refreshWidget(); // also clears the widget's "new alert" note
  } catch (e) {
    // Error type only: never log message contents.
    console.warn('SMS sync failed:', e instanceof Error ? e.name : 'unknown');
  }
}

/**
 * Keeps the database in step with the native inbox: on launch, whenever the
 * app returns to the foreground, and when the receiver reports a new SMS
 * while the app is running.
 */
export function useSmsSync(): void {
  useEffect(() => {
    syncSmsInbox();

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncSmsInbox();
    });
    const sms = SmsInbox?.addListener('onSms', syncSmsInbox);

    return () => {
      appState.remove();
      sms?.remove();
    };
  }, []);
}
