import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { CategoryBars } from '@/components/category-bars';
import { MonthPicker } from '@/components/month-picker';
import { EmptyState, Row, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TransactionRow, type TransactionRowData } from '@/components/transaction-row';
import { MoneyColors, Spacing } from '@/constants/theme';
import { db } from '@/db/client';
import { categorySpendQuery, monthSummaryQuery, toMonthSummary, transactionsQuery } from '@/db/queries';
import { monthOf } from '@/domain/dates';
import { formatMinor } from '@/domain/money';

export default function DashboardScreen() {
  const [month, setMonth] = useState(() => monthOf(Date.now()));
  const deps = [month.year, month.month];
  const { data: summaryRows } = useLiveQuery(monthSummaryQuery(db, month), deps);
  const { data: spend } = useLiveQuery(categorySpendQuery(db, month), deps);
  const { data: latest } = useLiveQuery(transactionsQuery(db, { month, limit: 5 }), deps);
  const summary = toMonthSummary(summaryRows[0]);

  return (
    <Screen title="Dashboard">
      <MonthPicker month={month} onChange={setMonth} />

      <Row>
        <Stat label="Income" value={formatMinor(summary.incomeMinor)} color={MoneyColors.income} />
        <Stat label="Expenses" value={formatMinor(summary.expenseMinor)} color={MoneyColors.expense} />
      </Row>
      <Stat label="Net cash flow" value={formatMinor(summary.netMinor)} />

      {summary.count === 0 ? (
        <EmptyState
          title="No transactions this month"
          hint="Bank SMS from your sender will appear here once SMS access is enabled in Settings."
        />
      ) : (
        <>
          {spend.length > 0 ? (
            <Section title="Spending by category">
              <CategoryBars rows={spend} />
            </Section>
          ) : null}

          <Section
            title="Latest"
            right={
              <Link href="/transactions" asChild>
                <Pressable hitSlop={8}>
                  <ThemedText type="linkPrimary">See all</ThemedText>
                </Pressable>
              </Link>
            }>
            {(latest as TransactionRowData[]).map((t) => (
              <TransactionRow key={t.id} item={t} />
            ))}
          </Section>
        </>
      )}

      <ThemedText type="small" themeColor="textSecondary">
        Totals only include transactions that arrived by SMS. This is an estimate, not your live bank balance.
      </ThemedText>
    </Screen>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <ThemedView type="backgroundElement" style={styles.stat}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={color ? { color } : undefined}>
        {value}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
});
