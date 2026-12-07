import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryBars } from '@/components/category-bars';
import { Icon } from '@/components/icon';
import { Logo } from '@/components/logo';
import { MonthPicker } from '@/components/month-picker';
import { EmptyState, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { ThemeToggle } from '@/components/theme-toggle';
import { ThemedText } from '@/components/themed-text';
import { TransactionRow, type TransactionRowData } from '@/components/transaction-row';
import { Radius, Spacing } from '@/constants/theme';
import { db } from '@/db/client';
import { categorySpendQuery, monthSummaryQuery, toMonthSummary, transactionsQuery } from '@/db/queries';
import { monthOf } from '@/domain/dates';
import { formatMinor } from '@/domain/money';
import { useTheme } from '@/hooks/use-theme';

export default function HomeScreen() {
  const theme = useTheme();
  const [month, setMonth] = useState(() => monthOf(Date.now()));
  const deps = [month.year, month.month];
  const { data: summaryRows } = useLiveQuery(monthSummaryQuery(db, month), deps);
  const { data: spend } = useLiveQuery(categorySpendQuery(db, month), deps);
  const { data: latest } = useLiveQuery(transactionsQuery(db, { month, limit: 5 }), deps);
  const summary = toMonthSummary(summaryRows[0]);
  const overspent = summary.netMinor < 0;

  return (
    <Screen
      header={
        <View style={styles.header}>
          <Logo />
          <ThemeToggle />
        </View>
      }>
      <MonthPicker month={month} onChange={setMonth} />

      <View style={styles.hero}>
        <ThemedText type="money" style={overspent ? { color: theme.danger } : undefined} adjustsFontSizeToFit numberOfLines={1}>
          {`${overspent ? '−' : ''}${formatMinor(Math.abs(summary.netMinor))}`}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {overspent ? 'Spent more than came in this month' : 'Left this month'}
        </ThemedText>
      </View>

      <View style={styles.cards}>
        <Total label="In" value={summary.incomeMinor} bg={theme.ink} fg={theme.onInk} icon={{ ios: 'arrow.down.left', android: 'south_west' }} />
        <Total label="Out" value={summary.expenseMinor} bg={theme.accent} fg={theme.onAccent} icon={{ ios: 'arrow.up.right', android: 'north_east' }} />
      </View>

      {summary.count === 0 ? (
        <EmptyState
          title="No transactions this month"
          hint="Bank SMS from your sender will appear here once SMS access is on in Settings."
        />
      ) : (
        <>
          <Section
            title="Recent"
            right={
              <Link href="/transactions" asChild>
                <Pressable hitSlop={8} accessibilityRole="link">
                  <ThemedText type="linkPrimary">See all</ThemedText>
                </Pressable>
              </Link>
            }>
            <View>
              {(latest as TransactionRowData[]).map((t) => (
                <TransactionRow key={t.id} item={t} />
              ))}
            </View>
          </Section>

          {spend.length > 0 ? (
            <Section title="Spending by category">
              <CategoryBars rows={spend} />
            </Section>
          ) : null}
        </>
      )}

      <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
        Totals only include transactions that arrived by SMS. This is an estimate, not your live bank balance.
      </ThemedText>
    </Screen>
  );
}

function Total({
  label,
  value,
  bg,
  fg,
  icon,
}: {
  label: string;
  value: number;
  bg: string;
  fg: string;
  icon: React.ComponentProps<typeof Icon>['name'];
}) {
  return (
    <View style={[styles.total, { backgroundColor: bg }]} accessible accessibilityLabel={`${label} ${formatMinor(value)}`}>
      <View style={styles.totalLabel}>
        <Icon name={icon} size={14} color={fg} />
        <ThemedText type="eyebrow" style={{ color: fg, opacity: 0.8, letterSpacing: 1.5 }}>
          {label}
        </ThemedText>
      </View>
      <ThemedText type="smallBold" style={[styles.totalValue, { color: fg }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatMinor(value)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { gap: 2, paddingTop: Spacing.two },
  cards: { flexDirection: 'row', gap: Spacing.two },
  total: { flex: 1, borderRadius: Radius.card, padding: 14, gap: 6 },
  totalLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  totalValue: { fontSize: 17, fontVariant: ['tabular-nums'] },
  note: { fontSize: 12, lineHeight: 17 },
});
