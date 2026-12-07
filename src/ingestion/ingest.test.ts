import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { categoryRules, rawMessages, transactions } from '@/db/schema';
import { seedDefaults } from '@/db/seed';
import { createTestDb, testDeps } from '@/db/test-db';
import { DEPOSIT_IBFT, SENDER, WITHDRAW_QR, alert } from '@/parser/__fixtures__/nabil';
import { nabilParser } from '@/parser/nabil';
import type { BankParser } from '@/parser/types';

import { ingestMessages } from './ingest';
import { editTransaction, reprocessMessages } from './reprocess';

const sms = (body: string, nativeId?: number, sender = SENDER) => ({
  nativeId,
  sender,
  body,
  receivedAt: 5_000,
});

describe('ingestMessages', () => {
  it('imports both confirmed samples with direction, amount and category', () => {
    const db = createTestDb();
    const report = ingestMessages(db, [sms(DEPOSIT_IBFT, 1), sms(WITHDRAW_QR, 2)], testDeps());

    expect(report.outcomes.map((o) => o.kind)).toEqual(['imported', 'imported']);
    expect(report.ackIds).toEqual([1, 2]);

    const rows = db.select().from(transactions).all();
    expect(rows.map((r) => [r.direction, r.amountMinor, r.categoryId])).toEqual([
      ['income', 250000, 'transfers'], // FON:IBFT default rule
      ['expense', 127500, null], // no rule for QR: left for the user
    ]);
    expect(db.select().from(rawMessages).all().every((r) => r.status === 'parsed')).toBe(true);
  });

  it('is idempotent for the same SMS delivered twice (same or later batch)', () => {
    const db = createTestDb();
    const deps = testDeps();
    ingestMessages(db, [sms(DEPOSIT_IBFT, 1), sms(DEPOSIT_IBFT, 2)], deps);
    const again = ingestMessages(db, [sms(DEPOSIT_IBFT, 3)], deps);

    expect(again.outcomes).toEqual([{ kind: 'duplicate' }]);
    expect(again.ackIds).toEqual([3]); // duplicates are still acked so the native inbox drains
    expect(db.select().from(transactions).all()).toHaveLength(1);
    expect(db.select().from(rawMessages).all()).toHaveLength(1);
  });

  it('treats whitespace-only differences as the same message', () => {
    const db = createTestDb();
    ingestMessages(db, [sms(DEPOSIT_IBFT), sms(DEPOSIT_IBFT.replace('\n', '  '))], testDeps());
    expect(db.select().from(transactions).all()).toHaveLength(1);
  });

  it('survives a crash before ack: re-draining the same rows adds nothing', () => {
    const db = createTestDb();
    const deps = testDeps();
    ingestMessages(db, [sms(DEPOSIT_IBFT, 7), sms(WITHDRAW_QR, 8)], deps);
    // App killed before ack -> native inbox hands the same rows over again.
    const replay = ingestMessages(db, [sms(DEPOSIT_IBFT, 7), sms(WITHDRAW_QR, 8)], deps);
    expect(replay.outcomes.map((o) => o.kind)).toEqual(['duplicate', 'duplicate']);
    expect(db.select().from(transactions).all()).toHaveLength(2);
  });

  it('keeps two genuine transactions with the same amount', () => {
    const db = createTestDb();
    ingestMessages(
      db,
      [sms(alert({ amount: '500.00', time: '10:00:00' })), sms(alert({ amount: '500.00', time: '10:05:00' }))],
      testDeps()
    );
    expect(db.select().from(transactions).all()).toHaveLength(2);
  });

  it('stores unknown formats as needs-review without creating a transaction', () => {
    const db = createTestDb();
    const report = ingestMessages(db, [sms(alert({ verb: 'reversed' }), 1)], testDeps());
    expect(report.outcomes[0]).toMatchObject({ kind: 'needs-review', reason: 'unknown-format' });
    expect(db.select().from(transactions).all()).toHaveLength(0);
    expect(db.select().from(rawMessages).get()).toMatchObject({
      status: 'needs-review',
      parseError: 'unknown-format',
    });
  });

  it('ignores (but acks) messages from other senders without storing them', () => {
    const db = createTestDb();
    const report = ingestMessages(db, [sms(DEPOSIT_IBFT, 4, 'SOMEBANK')], testDeps());
    expect(report.outcomes[0]).toEqual({ kind: 'ignored', reason: 'sender-mismatch' });
    expect(report.ackIds).toEqual([4]);
    expect(db.select().from(rawMessages).all()).toHaveLength(0);
  });

  it('uses the longest matching category rule', () => {
    const db = createTestDb();
    db.insert(categoryRules).values({ matchPrefix: 'MPAY', categoryId: 'shopping' }).run();
    db.insert(categoryRules).values({ matchPrefix: 'MPAY FPQR', categoryId: 'food' }).run();
    ingestMessages(db, [sms(WITHDRAW_QR)], testDeps());
    expect(db.select().from(transactions).get()?.categoryId).toBe('food');
  });

  it('does not re-seed defaults the user deleted', () => {
    const db = createTestDb();
    db.delete(categoryRules).run();
    seedDefaults(db, 1);
    expect(db.select().from(categoryRules).all()).toHaveLength(0);
  });
});

describe('reprocessMessages', () => {
  /** A future parser version that also understands "reversed" as income. */
  const v2: BankParser = {
    version: 2,
    parse(input, allowed) {
      const body = input.body.replace('has been reversed', 'has been deposited');
      return nabilParser.parse({ ...input, body }, allowed);
    },
  };

  it('imports previously unrecognised messages after a parser fix, exactly once', () => {
    const db = createTestDb();
    const deps = testDeps();
    ingestMessages(db, [sms(alert({ verb: 'reversed', amount: '75.00' }))], deps);

    const first = reprocessMessages(db, { ...deps, parser: v2 });
    const second = reprocessMessages(db, { ...deps, parser: v2 });

    expect(first).toMatchObject({ examined: 1, created: 1 });
    expect(second.examined).toBe(0);
    const rows = db.select().from(transactions).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ direction: 'income', amountMinor: 7500 });
  });

  it('refreshes parsed fields but keeps user edits', () => {
    const db = createTestDb();
    const deps = testDeps();
    const { outcomes } = ingestMessages(db, [sms(DEPOSIT_IBFT), sms(WITHDRAW_QR)], deps);
    const [edited, untouched] = outcomes.map((o) => (o.kind === 'imported' ? o.transactionId : ''));

    editTransaction(db, edited, { categoryId: 'income', description: 'Salary top-up' }, 9);
    db.update(transactions).set({ amountMinor: 1 }).run(); // simulate an old parser bug

    const report = reprocessMessages(db, { ...deps, parser: v2 });
    expect(report).toMatchObject({ examined: 2, updated: 2, created: 0 });

    const get = (id: string) => db.select().from(transactions).where(eq(transactions.id, id)).get();
    expect(get(edited)).toMatchObject({
      amountMinor: 250000,
      categoryId: 'income',
      description: 'Salary top-up',
      userEdited: true,
    });
    expect(get(untouched)).toMatchObject({ amountMinor: 127500, description: 'MPAY FPQR,10000002' });
  });

  it('never deletes an existing transaction when a newer parser fails', () => {
    const db = createTestDb();
    const deps = testDeps();
    ingestMessages(db, [sms(DEPOSIT_IBFT)], deps);
    const broken: BankParser = {
      version: 3,
      parse: () => ({ ok: false, status: 'needs-review', reason: 'unknown-format' }),
    };
    const report = reprocessMessages(db, { ...deps, parser: broken });
    expect(report.stillNeedsReview).toBe(1);
    expect(db.select().from(transactions).all()).toHaveLength(1);
    expect(db.select().from(rawMessages).get()?.status).toBe('needs-review');
  });
});
