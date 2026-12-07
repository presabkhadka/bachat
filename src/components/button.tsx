import type { ReactNode } from 'react';
import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Variant = 'ink' | 'accent' | 'outline' | 'danger';

/** Pill button, the same shapes as the landing page's buttons. */
export function Button({
  label,
  onPress,
  variant = 'ink',
  size = 'md',
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'sm' | 'md';
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const look = {
    ink: { bg: theme.ink, fg: theme.onInk, border: theme.ink },
    accent: { bg: theme.accent, fg: theme.onAccent, border: theme.accent },
    outline: { bg: theme.backgroundElement, fg: theme.text, border: theme.border },
    danger: { bg: theme.backgroundElement, fg: theme.danger, border: theme.border },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      hitSlop={size === 'sm' ? 6 : 0}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        { backgroundColor: look.bg, borderColor: look.border, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {icon}
      <ThemedText type={size === 'sm' ? 'link' : 'smallBold'} style={{ color: look.fg, fontWeight: 600 }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  md: { paddingVertical: 14, paddingHorizontal: Spacing.four },
  sm: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: Spacing.three },
});
