import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { type MonthKey, formatMonth, shiftMonth } from '@/domain/dates';

export function MonthPicker({ month, onChange }: { month: MonthKey; onChange: (m: MonthKey) => void }) {
  return (
    <View style={styles.row}>
      <Pressable onPress={() => onChange(shiftMonth(month, -1))} hitSlop={12}>
        <ThemedText type="linkPrimary">‹ Prev</ThemedText>
      </Pressable>
      <ThemedText type="smallBold" style={styles.label}>
        {formatMonth(month)}
      </ThemedText>
      <Pressable onPress={() => onChange(shiftMonth(month, 1))} hitSlop={12}>
        <ThemedText type="linkPrimary">Next ›</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { flex: 1, textAlign: 'center' },
});
