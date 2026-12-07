import { describe, expect, it } from 'vitest';

import { rawMessages, transactions } from '@/db/schema';
import { createTestDb, testDeps } from '@/db/test-db';
import { DEPOSIT_IBFT, SENDER, WITHDRAW_QR, alert } from '@/parser/__fixtures__/nabil';

import { type InboxPort, drainInbox } from './drain';

/** In-memory stand-in for the Kotlin SmsInboxStore. */
function fakeInbox(bodies: string[], sender = SENDER) {
  let rows = bodies.map((body, i) => ({ nativeId: i + 1, sender, body, receivedAt: 1_000 + i }));
  const inbox: InboxPort & { rows: () => typeof rows; failAck: boolean } = {
    failAck: false,
    getPending: () => [...rows],
    ack(ids) {
      if (inbox.failAck) throw new Error('process killed before ack');
      rows = rows.filter((r) => !ids.includes(r.nativeId));
    },
    getSenderId: () => SENDER,
    rows: () => rows,
  };
  return inbox;
}

describe('drainInbox', () => {
  it('imports pending SMS and empties the native inbox', () => {
    const db = createTestDb();
    const inbox = fakeInbox([DEPOSIT_IBFT, WITHDRAW_QR, alert({ verb: 'reversed' })]);

    const report = drainInbox(db, inbox, testDeps());

    expect(report.outcomes.map((o) => o.kind)).toEqual(['imported', 'imported', 'needs-review']);
    expect(inbox.rows()).toHaveLength(0);
    expect(db.select().from(transactions).all()).toHaveLength(2);
    expect(db.select().from(rawMessages).all()).toHaveLength(3);
  });

  it('is a no-op when the inbox is empty', () => {
    const db = createTestDb();
    expect(drainInbox(db, fakeInbox([]), testDeps())).toEqual({ outcomes: [], ackIds: [] });
  });

  it('keeps rows when ack fails, and the replay creates no duplicates', () => {
    const db = createTestDb();
    const deps = testDeps();
    const inbox = fakeInbox([DEPOSIT_IBFT]);

    inbox.failAck = true;
    expect(() => drainInbox(db, inbox, deps)).toThrow();
    expect(inbox.rows()).toHaveLength(1); // still in native inbox

    inbox.failAck = false;
    const replay = drainInbox(db, inbox, deps);
    expect(replay.outcomes).toEqual([{ kind: 'duplicate' }]);
    expect(inbox.rows()).toHaveLength(0);
    expect(db.select().from(transactions).all()).toHaveLength(1);
  });
});
