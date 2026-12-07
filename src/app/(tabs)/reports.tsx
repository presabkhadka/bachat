import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useState } from 'react';

import { CategoryBars } from '@/components/category-bars';
import { MonthBars } from '@/components/month-bars';
import { MonthPicker } from '@/components/month-picker';
import { EmptyState, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { TransactionRow } from '@/components/transaction-row';
import { db } from '@/db/client';
import { categorySpendQuery, fillMonths, largestExpensesQuery, monthlyTotalsQuery } from '@/db/queries';
import { monthOf } from '@/domain/dates';

const TREND_MONTHS = 6;

export default function ReportsScreen() {
  const [month, setMonth] = useState(() => monthOf(Date.now()));
  const deps = [month.year, month.month];
  const { data: monthly } = useLiveQuery(monthlyTotalsQuery(db, month, TREND_MONTHS), deps);
  const { data: spend } = useLiveQuery(categorySpendQuery(db, month), deps);
  const { data: largest } = useLiveQuery(largestExpensesQuery(db, month), deps);
  const series = fillMonths(monthly, month, TREND_MONTHS);
  const hasAny = series.some((s) => s.incomeMinor > 0 || s.expenseMinor > 0);

  return (
    <Screen title="Reports">
      <MonthPicker month={month} onChange={setMonth} />

      {!hasAny ? (
        <EmptyState title="Nothing to report yet" hint="Reports appear once a few transactions are recorded." />
      ) : (
        <>
          <Section title={`Income vs expenses · last ${TREND_MONTHS} months`}>
            <MonthBars series={series} />
          </Section>

          <Section title="Spending by category">
            {spend.length > 0 ? (
              <CategoryBars rows={spend} />
            ) : (
              <EmptyState title="No expenses this month" hint="Pick another month above." />
            )}
          </Section>

          {largest.length > 0 ? (
            <Section title="Largest expenses">
              {largest.map((t) => (
                <TransactionRow
                  key={t.id}
                  item={{ ...t, direction: 'expense', categoryName: t.categoryName ?? null }}
                />
              ))}
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}
