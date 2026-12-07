import { describe, expect, it } from 'vitest';

import { categories, rawMessages, transactions } from '@/db/schema';
import { createTestDb, testDeps } from '@/db/test-db';
import { ingestMessages } from '@/ingestion/ingest';
import { editTransaction, reprocessMessages } from '@/ingestion/reprocess';
import { DEPOSIT_IBFT, SENDER, WITHDRAW_QR, alert } from '@/parser/__fixtures__/nabil';
import type { BankParser } from '@/parser/types';

import { addCategory, transactionsCsv } from './actions';
import { importTransactionsCsv, parseCsv, parseNptTimestamp } from './import';

const sms = (body: string) => ({ sender: SENDER, body, receivedAt: 0 });
const HEADER = 'date_npt,direction,amount,currency,category,description,counterparty,account';

/** A phone with data: an edited transaction in a custom category, and a tricky description. */
function exportedCsv() {
  const db = createTestDb();
  const { outcomes } = ingestMessages(
    db,
    [sms(DEPOSIT_IBFT), sms(WITHDRAW_QR), sms(alert({ amount: '7.50', remarks: '=SUM(A1), "x"' }))],
    testDeps()
  );
  const qr = outcomes[1].kind === 'imported' ? outcomes[1].transactionId : '';
  const loan = addCategory(db, 'Loan payment', 1);
  editTransaction(db, qr, { categoryId: loan, merchantOrCounterparty: 'Bikram mama' }, 2);
  return { csv: transactionsCsv(db), source: db };
}

const snapshot = (db: ReturnType<typeof createTestDb>) =>
  transactionsCsv(db); // the export itself is a full, order-stable description of the data

describe('CSV import', () => {
  it('round-trips an export into a fresh install exactly', () => {
    const { csv } = exportedCsv();
    const fresh = createTestDb();
    const report = importTransactionsCsv(fresh, csv, testDeps());

    expect(report).toEqual({ imported: 3, duplicates: 0, categoriesCreated: ['Loan payment'], errors: [] });
    expect(snapshot(fresh)).toBe(csv);
    expect(fresh.select().from(transactions).all().every((t) => t.userEdited)).toBe(true);
  });

  it('is idempotent: importing the same file twice adds nothing', () => {
    const { csv } = exportedCsv();
    const fresh = createTestDb();
    importTransactionsCsv(fresh, csv, testDeps());
    const again = importTransactionsCsv(fresh, csv, testDeps());
    expect(again).toMatchObject({ imported: 0, duplicates: 3, categoriesCreated: [] });
    expect(fresh.select().from(transactions).all()).toHaveLength(3);
  });

  it('skips rows already captured from SMS', () => {
    const { csv } = exportedCsv();
    const db = createTestDb();
    const deps = testDeps(); // one id sequence, as with real UUIDs
    ingestMessages(db, [sms(DEPOSIT_IBFT)], deps);
    expect(importTransactionsCsv(db, csv, deps)).toMatchObject({ imported: 2, duplicates: 1 });
  });

  it('reuses existing categories case-insensitively', () => {
    const { csv } = exportedCsv();
    const db = createTestDb();
    addCategory(db, 'LOAN PAYMENT', 1);
    expect(importTransactionsCsv(db, csv, testDeps()).categoriesCreated).toEqual([]);
    expect(db.select().from(categories).all().filter((c) => /loan/i.test(c.name))).toHaveLength(1);
  });

  it('keeps imported rows out of parser reprocessing', () => {
    const { csv } = exportedCsv();
    const db = createTestDb();
    importTransactionsCsv(db, csv, testDeps());
    const v2: BankParser = { version: 2, parse: () => ({ ok: false, status: 'needs-review', reason: 'x' }) };
    expect(reprocessMessages(db, { ...testDeps(), parser: v2 }).examined).toBe(0);
    expect(db.select().from(rawMessages).all().every((r) => r.status === 'imported')).toBe(true);
  });

  it('rejects files that are not an export', () => {
    const report = importTransactionsCsv(createTestDb(), 'a,b,c\n1,2,3\n', testDeps());
    expect(report.imported).toBe(0);
    expect(report.errors[0].line).toBe(1);
  });

  it('reports bad rows by line and imports the good ones', () => {
    const csv = [
      HEADER,
      '2026-12-06 10:15:30,income,2500.00,NPR,,ok,,',
      '2026-13-06 10:15:30,income,1.00,NPR,,bad date,,',
      '2026-12-06 10:00:00,refund,1.00,NPR,,bad direction,,',
      '2026-12-06 10:00:00,expense,0.00,NPR,,zero,,',
      '2026-12-06 10:00:00,expense,1.00,NPR',
    ].join('\n');
    const report = importTransactionsCsv(createTestDb(), csv, testDeps());
    expect(report.imported).toBe(1);
    expect(report.errors.map((e) => e.line)).toEqual([3, 4, 5, 6]);
  });
});

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, embedded commas/newlines, CRLF and BOM', () => {
    expect(parseCsv('﻿a,"b,1","c ""q""","d\nnext"\r\n1,,3,\n')).toEqual([
      ['a', 'b,1', 'c "q"', 'd\nnext'],
      ['1', '', '3', ''],
    ]);
  });
});

describe('parseNptTimestamp', () => {
  it('converts Nepal time and rejects impossible dates', () => {
    expect(parseNptTimestamp('2026-12-06 10:15:30')).toBe(Date.UTC(2026, 11, 6, 4, 30, 30));
    expect(parseNptTimestamp('2026-02-31 00:00:00')).toBeNull();
    expect(parseNptTimestamp('06/12/2026 10:15:30')).toBeNull();
  });
});
