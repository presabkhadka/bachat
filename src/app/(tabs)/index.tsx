import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { EmptyState, Row, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { db } from '@/db/client';
import { monthSummaryQuery, toMonthSummary } from '@/db/queries';
import { formatMonth, monthOf, shiftMonth } from '@/domain/dates';
import { formatMinor } from '@/domain/money';

export default function DashboardScreen() {
  const [month, setMonth] = useState(() => monthOf(Date.now()));
  const { data } = useLiveQuery(monthSummaryQuery(db, month), [month.year, month.month]);
  const summary = toMonthSummary(data[0]);

  return (
    <Screen title="Dashboard">
      <Row>
        <Pressable onPress={() => setMonth((m) => shiftMonth(m, -1))} hitSlop={12}>
          <ThemedText type="linkPrimary">‹ Prev</ThemedText>
        </Pressable>
        <ThemedText type="smallBold" style={styles.month}>
          {formatMonth(month)}
        </ThemedText>
        <Pressable onPress={() => setMonth((m) => shiftMonth(m, 1))} hitSlop={12}>
          <ThemedText type="linkPrimary">Next ›</ThemedText>
        </Pressable>
      </Row>

      <Row>
        <Stat label="Income" value={formatMinor(summary.incomeMinor)} />
        <Stat label="Expenses" value={formatMinor(summary.expenseMinor)} />
      </Row>
      <Stat label="Net cash flow" value={formatMinor(summary.netMinor)} />

      {summary.count === 0 ? (
        <EmptyState
          title="No transactions this month"
          hint="Bank SMS from NABIL_ALERT will appear here once SMS access is enabled in Settings."
        />
      ) : null}

      <ThemedText type="small" themeColor="textSecondary">
        Totals only include transactions that arrived by SMS. This is not your live bank balance.
      </ThemedText>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <ThemedView type="backgroundElement" style={styles.stat}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  month: { flex: 1, textAlign: 'center' },
  stat: { flex: 1, borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
});
