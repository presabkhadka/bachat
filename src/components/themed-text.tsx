import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?:
    | 'default'
    | 'title'
    | 'subtitle'
    | 'small'
    | 'smallBold'
    | 'eyebrow'
    | 'money'
    | 'link'
    | 'linkPrimary'
    | 'code';
  themeColor?: ThemeColor;
};

const DEFAULT_COLOR: Partial<Record<NonNullable<ThemedTextProps['type']>, ThemeColor>> = {
  eyebrow: 'accentText',
  linkPrimary: 'accentText',
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const color = theme[themeColor ?? DEFAULT_COLOR[type] ?? 'text'];
  return <Text style={[styles.base, { color }, styles[type], style]} {...rest} />;
}

// Sizes and tracking follow the landing page: tight semibold headings, quiet body text.
const styles = StyleSheet.create({
  base: { fontFamily: Fonts.sans },
  default: { fontSize: 16, lineHeight: 24, fontWeight: 400 },
  small: { fontSize: 14, lineHeight: 20, fontWeight: 400 },
  smallBold: { fontSize: 15, lineHeight: 21, fontWeight: 600, letterSpacing: -0.15 },
  title: { fontSize: 34, lineHeight: 40, fontWeight: 600, letterSpacing: -1.4 },
  subtitle: { fontSize: 24, lineHeight: 30, fontWeight: 600, letterSpacing: -0.8 },
  eyebrow: { fontSize: 11, lineHeight: 16, fontWeight: 600, letterSpacing: 2, textTransform: 'uppercase' },
  money: { fontSize: 38, lineHeight: 44, fontWeight: 600, letterSpacing: -1.6, fontVariant: ['tabular-nums'] },
  link: { fontSize: 14, lineHeight: 20, fontWeight: 500 },
  linkPrimary: { fontSize: 14, lineHeight: 20, fontWeight: 600 },
  code: { fontFamily: Fonts.mono, fontSize: 12, lineHeight: 18 },
});
