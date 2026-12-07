import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { setThemePreference } from '@/theme/preference';

/** One-tap switch between light and dark. Settings → Appearance also offers "System". */
export function ThemeToggle() {
  const theme = useTheme();
  const dark = useIsDark();
  return (
    <Pressable
      onPress={() => setThemePreference(dark ? 'light' : 'dark')}
      accessibilityRole="button"
      accessibilityLabel={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Icon
        name={dark ? { ios: 'sun.max', android: 'light_mode' } : { ios: 'moon', android: 'dark_mode' }}
        color={theme.text}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
