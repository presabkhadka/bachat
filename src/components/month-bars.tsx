import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { MonthKey } from '@/domain/dates';
import { useTheme } from '@/hooks/use-theme';

const SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const HEIGHT = 120;

/** Paired income (ink) and expense (orange) columns per month, matching the home screen cards. */
export function MonthBars({ series }: { series: { month: MonthKey; incomeMinor: number; expenseMinor: number }[] }) {
  const theme = useTheme();
  const income = { backgroundColor: theme.ink };
  const expense = { backgroundColor: theme.accent };
  const max = Math.max(1, ...series.flatMap((s) => [s.incomeMinor, s.expenseMinor]));
  return (
    <View>
      <View style={styles.chart}>
        {series.map((s) => (
          <View key={`${s.month.year}-${s.month.month}`} style={styles.group}>
            <View style={styles.pair}>
              <View style={[styles.bar, income, { height: Math.max(2, (s.incomeMinor / max) * HEIGHT) }]} />
              <View style={[styles.bar, expense, { height: Math.max(2, (s.expenseMinor / max) * HEIGHT) }]} />
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {SHORT[s.month.month - 1]}
            </ThemedText>
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <View style={[styles.dot, income]} />
        <ThemedText type="small" themeColor="textSecondary">
          In
        </ThemedText>
        <View style={[styles.dot, expense, styles.gap]} />
        <ThemedText type="small" themeColor="textSecondary">
          Out
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: HEIGHT + 24 },
  group: { alignItems: 'center', gap: Spacing.one, flex: 1 },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { width: 10, borderRadius: 4 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.two },
  dot: { width: 10, height: 10, borderRadius: 5 },
  gap: { marginLeft: Spacing.two },
});
