import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Tab screen: large title (or a custom header) above scrolling content. */
export function Screen({ title, header, children }: { title?: string; header?: ReactNode; children: ReactNode }) {
  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          {header ?? <ThemedText type="title">{title}</ThemedText>}
          {children}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

export function EmptyState({ title, hint }: { title: string; hint: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.empty, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {hint}
      </ThemedText>
    </View>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: Spacing.three,
    paddingTop: Spacing.four,
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
  },
  empty: { borderRadius: Radius.card, borderWidth: 1, borderStyle: 'dashed', padding: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', gap: Spacing.two },
});
