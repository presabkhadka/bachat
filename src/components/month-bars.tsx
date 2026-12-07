import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MoneyColors, Spacing } from '@/constants/theme';
import type { MonthKey } from '@/domain/dates';

const SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const HEIGHT = 120;

/** Paired income/expense columns per month (no chart library needed for this). */
export function MonthBars({ series }: { series: { month: MonthKey; incomeMinor: number; expenseMinor: number }[] }) {
  const max = Math.max(1, ...series.flatMap((s) => [s.incomeMinor, s.expenseMinor]));
  return (
    <View>
      <View style={styles.chart}>
        {series.map((s) => (
          <View key={`${s.month.year}-${s.month.month}`} style={styles.group}>
            <View style={styles.pair}>
              <View style={[styles.bar, styles.income, { height: Math.max(2, (s.incomeMinor / max) * HEIGHT) }]} />
              <View style={[styles.bar, styles.expense, { height: Math.max(2, (s.expenseMinor / max) * HEIGHT) }]} />
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {SHORT[s.month.month - 1]}
            </ThemedText>
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <View style={[styles.dot, styles.income]} />
        <ThemedText type="small" themeColor="textSecondary">
          Income
        </ThemedText>
        <View style={[styles.dot, styles.expense]} />
        <ThemedText type="small" themeColor="textSecondary">
          Expenses
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: HEIGHT + 24 },
  group: { alignItems: 'center', gap: Spacing.one, flex: 1 },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { width: 10, borderRadius: 3 },
  income: { backgroundColor: MoneyColors.income },
  expense: { backgroundColor: MoneyColors.expense },
  legend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.two },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
