import { StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Fonts } from '@/constants/theme';

/** The landing page logo: an orange tile with ब, optionally followed by the wordmark. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <View
      accessible={false}
      style={[styles.tile, { width: size, height: size, borderRadius: size * 0.325 }]}>
      <Text style={[styles.glyph, { fontSize: size * 0.5625, lineHeight: size * 0.8 }]}>ब</Text>
    </View>
  );
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="Bachat">
      <LogoMark size={size} />
      <ThemedText style={[styles.word, { fontSize: size * 0.625 }]}>Bachat</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tile: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.light.accent },
  glyph: { color: '#FFFFFF', fontWeight: 600, includeFontPadding: false },
  word: { fontFamily: Fonts.sans, fontWeight: 600, letterSpacing: -0.6, lineHeight: undefined },
});
