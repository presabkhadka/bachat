import { Link } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MoneyColors, Spacing } from '@/constants/theme';
import { formatDayMonth } from '@/domain/dates';
import { formatMinor } from '@/domain/money';
import type { Direction } from '@/domain/types';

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
  const income = item.direction === 'income';
  const title = item.merchantOrCounterparty ?? item.description ?? (income ? 'Deposit' : 'Withdrawal');
  return (
    <Link href={{ pathname: '/txn/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.row}>
        <View style={styles.main}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {title}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {`${formatDayMonth(item.at)} · ${item.categoryName ?? 'Uncategorized'}`}
          </ThemedText>
        </View>
        <ThemedText type="smallBold" style={income ? styles.income : styles.expense}>
          {`${income ? '+' : '−'}${formatMinor(item.amountMinor)}`}
        </ThemedText>
      </Pressable>
    </Link>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two },
  main: { flex: 1, gap: 2 },
  income: { color: MoneyColors.income },
  expense: { color: MoneyColors.expense },
});
