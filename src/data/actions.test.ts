import { describe, expect, it } from 'vitest';

import { categories, rawMessages, transactions } from '@/db/schema';
import { createTestDb, testDeps } from '@/db/test-db';
import { ingestMessages } from '@/ingestion/ingest';
import { editTransaction, reprocessMessages } from '@/ingestion/reprocess';
import { DEPOSIT_IBFT, SENDER, WITHDRAW_QR, alert } from '@/parser/__fixtures__/nabil';
import type { BankParser } from '@/parser/types';

import {
  addCategory,
  deleteAllData,
  deleteCategory,
  deleteTransaction,
  renameCategory,
  transactionsCsv,
} from './actions';

const sms = (body: string) => ({ sender: SENDER, body, receivedAt: 0 });

function seeded(bodies = [DEPOSIT_IBFT, WITHDRAW_QR]) {
  const db = createTestDb();
  const deps = testDeps();
  const { outcomes } = ingestMessages(db, bodies.map(sms), deps);
  const ids = outcomes.map((o) => (o.kind === 'imported' ? o.transactionId : ''));
  return { db, deps, ids };
}

describe('deleteTransaction', () => {
  it('removes the transaction and its SMS, and a parser upgrade does not resurrect it', () => {
    const { db, deps, ids } = seeded();
    deleteTransaction(db, ids[0]);
    expect(db.select().from(transactions).all()).toHaveLength(1);
    expect(db.select().from(rawMessages).all()).toHaveLength(1);

    // Re-parsing the remaining SMS with a newer version must not bring the deleted one back.
    const v9: BankParser = { version: 9, parse: () => ({ ok: false, status: 'needs-review', reason: 'x' }) };
    reprocessMessages(db, { ...deps, parser: v9 });
    expect(db.select().from(transactions).all()).toHaveLength(1);
  });
});

describe('deleteAllData', () => {
  it('clears transactions and SMS but keeps categories', () => {
    const { db } = seeded();
    deleteAllData(db);
    expect(db.select().from(transactions).all()).toHaveLength(0);
    expect(db.select().from(rawMessages).all()).toHaveLength(0);
    expect(db.select().from(categories).all().length).toBeGreaterThan(0);
  });
});

describe('categories', () => {
  it('adds with a unique slug, renames, and deleting uncategorizes transactions', () => {
    const { db, ids } = seeded();
    const a = addCategory(db, 'Rent', 1);
    const b = addCategory(db, 'rent', 1);
    expect([a, b]).toEqual(['rent', 'rent-2']);

    renameCategory(db, a, 'Rent & flat');
    editTransaction(db, ids[1], { categoryId: a }, 2);
    deleteCategory(db, a);

    const txn = db.select().from(transactions).all().find((t) => t.id === ids[1]);
    expect(txn?.categoryId).toBeNull();
    expect(() => addCategory(db, '   ', 1)).toThrow();
  });
});

describe('transactionsCsv', () => {
  it('exports exact decimals in NPT, escapes cells, and blocks formula injection', () => {
    const { db } = seeded([DEPOSIT_IBFT, alert({ amount: '1,234.05', remarks: '=HYPERLINK("x"), "quoted"' })]);
    const lines = transactionsCsv(db).trimEnd().split('\n');
    expect(lines[0]).toBe('date_npt,direction,amount,currency,category,description,counterparty,account');
    expect(lines[1]).toBe('2026-12-06 10:15:30,income,2500.00,NPR,Transfers,FON:IBFT:100000001,,123##45678');
    expect(lines[2]).toBe(
      `2027-01-01 10:00:00,expense,1234.05,NPR,,"'=HYPERLINK(""x""), ""quoted""",,123##45678`
    );
  });

  it('has only a header when empty', () => {
    expect(transactionsCsv(createTestDb())).toBe(
      'date_npt,direction,amount,currency,category,description,counterparty,account\n'
    );
  });
});
