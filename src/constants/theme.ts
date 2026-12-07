import { Platform } from 'react-native';

export { Colors, type Palette, type ThemeColor } from './colors';

/** General Sans is embedded through the expo-font config plugin (see app.json). */
export const Fonts = {
  sans: Platform.select({ android: 'GeneralSans', default: undefined }),
  mono: Platform.select({ ios: 'ui-monospace', default: 'monospace' }),
};

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Corner radii matching the landing page (rounded-xl / 2xl / 3xl, pills). */
export const Radius = {
  input: 14,
  card: 20,
  panel: 24,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
