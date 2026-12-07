import { and, gte, lt, sql } from 'drizzle-orm';

import { type MonthKey, monthRange } from '@/domain/dates';

import { transactions } from './schema';
import type { AppDb } from './types';

/** Bank time when known, else when the phone received the SMS. */
export const effectiveTime = sql<number>`coalesce(${transactions.occurredAt}, ${transactions.receivedAt})`;

export function monthSummaryQuery(db: AppDb, month: MonthKey) {
  const { start, end } = monthRange(month);
  return db
    .select({
      incomeMinor: sql<number>`coalesce(sum(case when ${transactions.direction} = 'income' then ${transactions.amountMinor} end), 0)`,
      expenseMinor: sql<number>`coalesce(sum(case when ${transactions.direction} = 'expense' then ${transactions.amountMinor} end), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .where(and(gte(effectiveTime, start), lt(effectiveTime, end)));
}

export interface MonthSummary {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  count: number;
}

export function toMonthSummary(row: { incomeMinor: number; expenseMinor: number; count: number } | undefined): MonthSummary {
  const incomeMinor = Number(row?.incomeMinor ?? 0);
  const expenseMinor = Number(row?.expenseMinor ?? 0);
  return { incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor, count: Number(row?.count ?? 0) };
}
