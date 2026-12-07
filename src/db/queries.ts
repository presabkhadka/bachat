import { and, desc, eq, gte, isNull, like, lt, or, sql } from 'drizzle-orm';

import { type MonthKey, NPT_OFFSET_MS, monthRange, shiftMonth } from '@/domain/dates';
import type { Direction } from '@/domain/types';

import { categories, transactions } from './schema';
import type { AppDb } from './types';

/** Bank time when known, else when the phone received the SMS. */
export const effectiveTime = sql<number>`coalesce(${transactions.occurredAt}, ${transactions.receivedAt})`;

const inMonth = (month: MonthKey) => {
  const { start, end } = monthRange(month);
  return and(gte(effectiveTime, start), lt(effectiveTime, end));
};

// ---------------------------------------------------------------- summaries

export function monthSummaryQuery(db: AppDb, month: MonthKey) {
  return db
    .select({
      incomeMinor: sql<number>`coalesce(sum(case when ${transactions.direction} = 'income' then ${transactions.amountMinor} end), 0)`,
      expenseMinor: sql<number>`coalesce(sum(case when ${transactions.direction} = 'expense' then ${transactions.amountMinor} end), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .where(inMonth(month));
}

export interface MonthSummary {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  count: number;
}

export function toMonthSummary(
  row: { incomeMinor: number; expenseMinor: number; count: number } | undefined
): MonthSummary {
  const incomeMinor = Number(row?.incomeMinor ?? 0);
  const expenseMinor = Number(row?.expenseMinor ?? 0);
  return { incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor, count: Number(row?.count ?? 0) };
}

/** Expenses per category for a month, largest first. Uncategorized has categoryId null. */
export function categorySpendQuery(db: AppDb, month: MonthKey) {
  return db
    .select({
      categoryId: transactions.categoryId,
      name: categories.name,
      totalMinor: sql<number>`sum(${transactions.amountMinor})`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.direction, 'expense'), inMonth(month)))
    .groupBy(transactions.categoryId)
    .orderBy(desc(sql`sum(${transactions.amountMinor})`));
}

/** Income and expense totals for the `count` months ending at `last`, in NPT buckets. */
export function monthlyTotalsQuery(db: AppDb, last: MonthKey, count: number) {
  const first = shiftMonth(last, -(count - 1));
  const start = monthRange(first).start;
  const end = monthRange(last).end;
  const bucket = sql<string>`strftime('%Y-%m', (${effectiveTime} + ${NPT_OFFSET_MS}) / 1000, 'unixepoch')`;
  return db
    .select({
      month: bucket,
      incomeMinor: sql<number>`coalesce(sum(case when ${transactions.direction} = 'income' then ${transactions.amountMinor} end), 0)`,
      expenseMinor: sql<number>`coalesce(sum(case when ${transactions.direction} = 'expense' then ${transactions.amountMinor} end), 0)`,
    })
    .from(transactions)
    .where(and(gte(effectiveTime, start), lt(effectiveTime, end)))
    .groupBy(bucket)
    .orderBy(bucket);
}

/** Fill months with no transactions so charts get a continuous series. */
export function fillMonths(
  rows: { month: string; incomeMinor: number; expenseMinor: number }[],
  last: MonthKey,
  count: number
): { month: MonthKey; incomeMinor: number; expenseMinor: number }[] {
  const byKey = new Map(rows.map((r) => [r.month, r]));
  return Array.from({ length: count }, (_, i) => {
    const month = shiftMonth(last, i - (count - 1));
    const key = `${month.year}-${String(month.month).padStart(2, '0')}`;
    const r = byKey.get(key);
    return { month, incomeMinor: Number(r?.incomeMinor ?? 0), expenseMinor: Number(r?.expenseMinor ?? 0) };
  });
}

// ---------------------------------------------------------------- lists

export interface TransactionFilter {
  month?: MonthKey;
  direction?: Direction;
  /** A category id, or 'none' for uncategorized. */
  categoryId?: string | 'none';
  search?: string;
  limit?: number;
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export function transactionsQuery(db: AppDb, f: TransactionFilter = {}) {
  const conditions = [];
  if (f.month) conditions.push(inMonth(f.month));
  if (f.direction) conditions.push(eq(transactions.direction, f.direction));
  if (f.categoryId === 'none') conditions.push(isNull(transactions.categoryId));
  else if (f.categoryId) conditions.push(eq(transactions.categoryId, f.categoryId));
  const term = f.search?.trim();
  if (term) {
    const pattern = `%${escapeLike(term)}%`;
    conditions.push(
      or(
        sql`${transactions.description} like ${pattern} escape '\\'`,
        sql`${transactions.merchantOrCounterparty} like ${pattern} escape '\\'`,
        sql`${categories.name} like ${pattern} escape '\\'`
      )
    );
  }

  const q = db
    .select({
      id: transactions.id,
      direction: transactions.direction,
      amountMinor: transactions.amountMinor,
      description: transactions.description,
      merchantOrCounterparty: transactions.merchantOrCounterparty,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      at: effectiveTime,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(effectiveTime), desc(transactions.createdAt));

  return f.limit ? q.limit(f.limit) : q;
}

export type TransactionListItem = Awaited<ReturnType<ReturnType<typeof transactionsQuery>['all']>>[number];

export function largestExpensesQuery(db: AppDb, month: MonthKey, limit = 5) {
  return db
    .select({
      id: transactions.id,
      amountMinor: transactions.amountMinor,
      description: transactions.description,
      merchantOrCounterparty: transactions.merchantOrCounterparty,
      categoryName: categories.name,
      at: effectiveTime,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.direction, 'expense'), inMonth(month)))
    .orderBy(desc(transactions.amountMinor))
    .limit(limit);
}

// `like` is re-exported for callers that build their own filters.
export { like };
