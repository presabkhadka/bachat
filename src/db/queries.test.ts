import { describe, expect, it } from 'vitest';

import { monthOf, monthRange, shiftMonth } from '@/domain/dates';
import { ingestMessages } from '@/ingestion/ingest';
import { editTransaction } from '@/ingestion/reprocess';
import { DEPOSIT_IBFT, SENDER, WITHDRAW_QR, alert } from '@/parser/__fixtures__/nabil';

import {
  categorySpendQuery,
  fillMonths,
  largestExpensesQuery,
  monthSummaryQuery,
  monthlyTotalsQuery,
  toMonthSummary,
  transactionsQuery,
} from './queries';
import { createTestDb, testDeps } from './test-db';

const sms = (body: string) => ({ sender: SENDER, body, receivedAt: 0 });
const DEC = { year: 2026, month: 12 };
const JAN = { year: 2027, month: 1 };

function seeded() {
  const db = createTestDb();
  const { outcomes } = ingestMessages(
    db,
    [
      sms(DEPOSIT_IBFT), // +2,500.00 06/12 (Transfers via rule)
      sms(WITHDRAW_QR), // -1,275.00 06/12
      sms(alert({ amount: '10.00', date: '31/12/2026', time: '23:59:59', remarks: 'TEA SHOP' })),
      sms(alert({ amount: '99.00', date: '01/01/2027', time: '00:00:00', remarks: 'BUS 50%_OFF' })),
      sms(alert({ verb: 'deposited', amount: '500.00', date: '15/11/2026', remarks: 'SALARY' })),
    ],
    testDeps()
  );
  const ids = outcomes.map((o) => (o.kind === 'imported' ? o.transactionId : ''));
  return { db, ids };
}

describe('month buckets (NPT)', () => {
  it('puts 00:10 NPT on 1 Jan in January, not December', () => {
    const t = Date.UTC(2026, 11, 31, 18, 25); // = 2027-01-01 00:10 NPT
    expect(monthOf(t)).toEqual(JAN);
    expect(monthRange(JAN).start).toBe(Date.UTC(2026, 11, 31, 18, 15));
  });

  it('shifts across years', () => {
    expect(shiftMonth(DEC, 1)).toEqual(JAN);
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
  });
});

describe('monthSummaryQuery', () => {
  it('totals match stored transactions and respect month boundaries', () => {
    const { db } = seeded();
    expect(toMonthSummary(monthSummaryQuery(db, DEC).get())).toEqual({
      incomeMinor: 250000,
      expenseMinor: 128500,
      netMinor: 121500,
      count: 3,
    });
    expect(toMonthSummary(monthSummaryQuery(db, JAN).get())).toEqual({
      incomeMinor: 0,
      expenseMinor: 9900,
      netMinor: -9900,
      count: 1,
    });
  });

  it('returns zeros for an empty month', () => {
    const db = createTestDb();
    expect(toMonthSummary(monthSummaryQuery(db, { year: 2026, month: 1 }).get())).toEqual({
      incomeMinor: 0,
      expenseMinor: 0,
      netMinor: 0,
      count: 0,
    });
  });
});

describe('categorySpendQuery', () => {
  it('groups expenses by category, uncategorized as null, largest first', () => {
    const { db, ids } = seeded();
    editTransaction(db, ids[2], { categoryId: 'food' }, 1); // TEA SHOP
    expect(categorySpendQuery(db, DEC).all()).toEqual([
      { categoryId: null, name: null, totalMinor: 127500, count: 1 },
      { categoryId: 'food', name: 'Food', totalMinor: 1000, count: 1 },
    ]);
  });
});

describe('monthlyTotalsQuery + fillMonths', () => {
  it('returns a continuous NPT-bucketed series', () => {
    const { db } = seeded();
    const rows = monthlyTotalsQuery(db, JAN, 4).all();
    expect(fillMonths(rows, JAN, 4)).toEqual([
      { month: { year: 2026, month: 10 }, incomeMinor: 0, expenseMinor: 0 },
      { month: { year: 2026, month: 11 }, incomeMinor: 50000, expenseMinor: 0 },
      { month: DEC, incomeMinor: 250000, expenseMinor: 128500 },
      { month: JAN, incomeMinor: 0, expenseMinor: 9900 },
    ]);
  });
});

describe('transactionsQuery', () => {
  it('lists newest first within a month', () => {
    const { db } = seeded();
    const rows = transactionsQuery(db, { month: DEC }).all();
    expect(rows.map((r) => r.amountMinor)).toEqual([1000, 127500, 250000]);
  });

  it('filters by direction and category (including uncategorized)', () => {
    const { db } = seeded();
    expect(transactionsQuery(db, { direction: 'income' }).all().map((r) => r.amountMinor)).toEqual([250000, 50000]);
    expect(transactionsQuery(db, { categoryId: 'transfers' }).all()).toHaveLength(1);
    expect(transactionsQuery(db, { categoryId: 'none', month: DEC }).all()).toHaveLength(2);
  });

  it('searches description and category name, case-insensitively, with literal % and _', () => {
    const { db } = seeded();
    expect(transactionsQuery(db, { search: 'fpqr' }).all()).toHaveLength(1);
    expect(transactionsQuery(db, { search: 'transfers' }).all()).toHaveLength(1);
    expect(transactionsQuery(db, { search: '50%_' }).all()).toHaveLength(1);
    expect(transactionsQuery(db, { search: '%' }).all()).toHaveLength(1);
  });
});

describe('largestExpensesQuery', () => {
  it('orders the month by amount', () => {
    const { db } = seeded();
    expect(largestExpensesQuery(db, DEC).all().map((r) => r.amountMinor)).toEqual([127500, 1000]);
  });
});
