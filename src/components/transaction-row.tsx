import { Link } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatDayMonth } from '@/domain/dates';
import { formatMinor } from '@/domain/money';
import type { Direction } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';

export interface TransactionRowData {
  id: string;
  direction: Direction;
  amountMinor: number;
  description: string | null;
  merchantOrCounterparty: string | null;
  categoryName: string | null;
  at: number;
}

export const TransactionRow = memo(function TransactionRow({ item }: { item: TransactionRowData }) {
  const theme = useTheme();
  const income = item.direction === 'income';
  const title = item.merchantOrCounterparty ?? item.description ?? (income ? 'Deposit' : 'Withdrawal');
  const category = item.categoryName ?? 'Uncategorized';
  return (
    <Link href={{ pathname: '/txn/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.row} android_ripple={{ color: theme.backgroundSelected }}>
        <View
          style={[styles.avatar, { backgroundColor: income ? `${theme.income}22` : theme.backgroundSelected }]}>
          <ThemedText type="smallBold" style={{ color: income ? theme.income : theme.text }}>
            {income ? '↙' : category.charAt(0).toUpperCase()}
          </ThemedText>
        </View>
        <View style={styles.main}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {title}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.meta}>
            {`${category} · ${formatDayMonth(item.at)}`}
          </ThemedText>
        </View>
        <ThemedText type="smallBold" style={[styles.amount, { color: income ? theme.income : theme.text }]}>
          {`${income ? '+' : '−'}${formatMinor(item.amountMinor)}`}
        </ThemedText>
      </Pressable>
    </Link>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, gap: 1 },
  meta: { fontSize: 13, lineHeight: 18 },
  amount: { fontVariant: ['tabular-nums'], marginLeft: Spacing.one },
});
