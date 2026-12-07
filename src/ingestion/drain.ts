import type { AppDb } from '@/db/types';

import { type IngestReport, type IncomingSms, ingestMessages } from './ingest';

/** The subset of the native SMS inbox the drain needs (faked in tests). */
export interface InboxPort {
  getPending(): (IncomingSms & { nativeId: number })[];
  ack(ids: number[]): void;
  getSenderId(): string;
}

export interface DrainDeps {
  newId: () => string;
  now: () => number;
}

/**
 * Move everything from the native inbox into the main database.
 * Rows are acked only after ingestMessages has committed them, so a crash in
 * between just replays them next time (and dedup makes the replay a no-op).
 */
export function drainInbox(db: AppDb, inbox: InboxPort, deps: DrainDeps): IngestReport {
  const pending = inbox.getPending();
  if (pending.length === 0) return { outcomes: [], ackIds: [] };

  const report = ingestMessages(db, pending, { ...deps, allowedSender: inbox.getSenderId() });
  inbox.ack(report.ackIds);
  return report;
}
