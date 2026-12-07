import { describe, expect, it } from 'vitest';

import { monthOf, monthRange, shiftMonth } from '@/domain/dates';
import { ingestMessages } from '@/ingestion/ingest';
import { DEPOSIT_IBFT, SENDER, WITHDRAW_QR, alert } from '@/parser/__fixtures__/nabil';

import { monthSummaryQuery, toMonthSummary } from './queries';
import { createTestDb, testDeps } from './test-db';

const sms = (body: string) => ({ sender: SENDER, body, receivedAt: 0 });

describe('month buckets (NPT)', () => {
  it('puts 00:10 NPT on 1 Jan in January, not December', () => {
    const t = Date.UTC(2026, 11, 31, 18, 25); // = 2027-01-01 00:10 NPT
    expect(monthOf(t)).toEqual({ year: 2027, month: 1 });
    expect(monthRange({ year: 2027, month: 1 }).start).toBe(Date.UTC(2026, 11, 31, 18, 15));
  });

  it('shifts across years', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
  });
});

describe('monthSummaryQuery', () => {
  it('totals match stored transactions and respect month boundaries', () => {
    const db = createTestDb();
    ingestMessages(
      db,
      [
        sms(DEPOSIT_IBFT), // +2,500.00 on 06/12/2026
        sms(WITHDRAW_QR), // -1,275.00 on 06/12/2026
        sms(alert({ amount: '10.00', date: '31/12/2026', time: '23:59:59' })), // still December
        sms(alert({ amount: '99.00', date: '01/01/2027', time: '00:00:00' })), // January
      ],
      testDeps()
    );

    const dec = toMonthSummary(monthSummaryQuery(db, { year: 2026, month: 12 }).get());
    expect(dec).toEqual({ incomeMinor: 250000, expenseMinor: 128500, netMinor: 121500, count: 3 });

    const jan = toMonthSummary(monthSummaryQuery(db, { year: 2027, month: 1 }).get());
    expect(jan).toEqual({ incomeMinor: 0, expenseMinor: 9900, netMinor: -9900, count: 1 });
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
