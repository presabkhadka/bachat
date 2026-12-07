import { FlashList } from '@shopify/flash-list';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useDeferredValue, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { MonthPicker } from '@/components/month-picker';
import { EmptyState } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TransactionRow, type TransactionRowData } from '@/components/transaction-row';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { listCategories } from '@/data/actions';
import { db } from '@/db/client';
import { transactionsQuery } from '@/db/queries';
import { type MonthKey, monthOf } from '@/domain/dates';
import type { Direction } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';

type DirectionFilter = 'all' | Direction;

export default function TransactionsScreen() {
  const theme = useTheme();
  const [month, setMonth] = useState<MonthKey | null>(() => monthOf(Date.now()));
  const [direction, setDirection] = useState<DirectionFilter>('all');
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const { data: cats } = useLiveQuery(listCategories(db));
  const { data } = useLiveQuery(
    transactionsQuery(db, {
      month: month ?? undefined,
      direction: direction === 'all' ? undefined : direction,
      categoryId,
      search: deferredSearch,
    }),
    [month?.year, month?.month, direction, categoryId, deferredSearch]
  );
  const rows = data as TransactionRowData[];

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Transactions</ThemedText>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search description or category"
            placeholderTextColor={theme.textSecondary}
            autoCorrect={false}
            style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          {month ? (
            <MonthPicker month={month} onChange={setMonth} />
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              All time
            </ThemedText>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label={month ? 'All time' : 'This month'} active={false} onPress={() => setMonth(month ? null : monthOf(Date.now()))} />
            <Chip label="All" active={direction === 'all'} onPress={() => setDirection('all')} />
            <Chip label="Income" active={direction === 'income'} onPress={() => setDirection('income')} />
            <Chip label="Expenses" active={direction === 'expense'} onPress={() => setDirection('expense')} />
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label="Any category" active={categoryId === undefined} onPress={() => setCategoryId(undefined)} />
            <Chip label="Uncategorized" active={categoryId === 'none'} onPress={() => setCategoryId('none')} />
            {cats.map((c) => (
              <Chip key={c.id} label={c.name} active={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
            ))}
          </ScrollView>
        </View>

        <FlashList
          data={rows}
          keyExtractor={keyOf}
          renderItem={renderRow}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={Separator}
          ListEmptyComponent={
            <EmptyState
              title="No matching transactions"
              hint="Change the month or filters, or wait for the next bank SMS."
            />
          }
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const keyOf = (item: TransactionRowData) => item.id;
const renderRow = ({ item }: { item: TransactionRowData }) => <TransactionRow item={item} />;

function Separator() {
  const theme = useTheme();
  return <View style={[styles.separator, { backgroundColor: theme.backgroundElement }]} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three, gap: Spacing.two },
  search: { borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  chips: { gap: Spacing.two, paddingVertical: Spacing.one },
  list: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: BottomTabInset + Spacing.three },
  separator: { height: StyleSheet.hairlineWidth },
});
