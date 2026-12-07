import { NativeModule, requireOptionalNativeModule } from 'expo';

import type { PendingSms, SmsInboxModuleEvents } from './SmsInbox.types';

declare class SmsInboxModule extends NativeModule<SmsInboxModuleEvents> {
  getPending(): PendingSms[];
  pendingCount(): number;
  ack(ids: number[]): void;
  getSenderId(): string;
  setSenderId(value: string): void;
  updateWidget(income: string, expense: string, monthKey: string): void;
  isIgnoringBatteryOptimizations(): boolean;
  requestIgnoreBatteryOptimizations(): void;
}

/** Null when the native module is not in the binary (e.g. Expo Go or a stale dev build). */
export default requireOptionalNativeModule<SmsInboxModule>('SmsInbox');
