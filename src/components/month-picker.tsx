import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { type MonthKey, formatMonth, shiftMonth } from '@/domain/dates';
import { useTheme } from '@/hooks/use-theme';

export function MonthPicker({ month, onChange }: { month: MonthKey; onChange: (m: MonthKey) => void }) {
  const theme = useTheme();
  const arrow = (step: -1 | 1) => (
    <Pressable
      onPress={() => onChange(shiftMonth(month, step))}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={step < 0 ? 'Previous month' : 'Next month'}
      style={({ pressed }) => [
        styles.arrow,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, opacity: pressed ? 0.6 : 1 },
      ]}>
      <Icon
        name={step < 0 ? { ios: 'chevron.left', android: 'chevron_left' } : { ios: 'chevron.right', android: 'chevron_right' }}
        color={theme.text}
      />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {arrow(-1)}
      <ThemedText type="smallBold" style={styles.label} accessibilityRole="header">
        {formatMonth(month)}
      </ThemedText>
      {arrow(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  arrow: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, textAlign: 'center' },
});
