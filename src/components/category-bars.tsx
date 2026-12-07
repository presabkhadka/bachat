import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MoneyColors, Spacing } from '@/constants/theme';
import { formatMinor } from '@/domain/money';
import { useTheme } from '@/hooks/use-theme';

export interface CategorySpend {
  categoryId: string | null;
  name: string | null;
  totalMinor: number;
}

/** Horizontal bars, one per category, scaled to the largest. */
export function CategoryBars({ rows }: { rows: CategorySpend[] }) {
  const theme = useTheme();
  const max = Math.max(1, ...rows.map((r) => Number(r.totalMinor)));
  return (
    <View style={styles.list}>
      {rows.map((r) => (
        <View key={r.categoryId ?? 'none'} style={styles.item}>
          <View style={styles.labels}>
            <ThemedText type="small" numberOfLines={1} style={styles.name}>
              {r.name ?? 'Uncategorized'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatMinor(Number(r.totalMinor))}
            </ThemedText>
          </View>
          <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
            <View style={[styles.fill, { width: `${(Number(r.totalMinor) / max) * 100}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.three },
  item: { gap: Spacing.one },
  labels: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  name: { flex: 1 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: MoneyColors.expense },
});
