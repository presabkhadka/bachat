/**
 * Bachat palette, shared with the landing page: cream paper, ink and a
 * single orange accent. Kept free of React Native imports so it can be
 * unit-tested (see colors.test.ts for the contrast checks).
 */
export const Colors = {
  light: {
    /** Page background (website `--primary`). */
    background: '#F3EEE3',
    /** Raised surfaces: cards, inputs, the tab bar. */
    backgroundElement: '#FBF8F2',
    /** Tracks, pressed states, quiet fills. */
    backgroundSelected: '#E9E2D3',
    border: '#DDD4C2',
    text: '#111111',
    textSecondary: '#5C574E',
    /** Brand orange for fills (buttons, bars, the "out" card). */
    accent: '#D9541E',
    /** Orange that stays readable as text on the background. */
    accentText: '#B23F10',
    onAccent: '#FFFFFF',
    /** Inverse surface: the dark "in" card and primary buttons. */
    ink: '#111111',
    onInk: '#F3EEE3',
    income: '#2F6B3C',
    warning: '#8A5A00',
    danger: '#B23F10',
  },
  dark: {
    background: '#111111',
    backgroundElement: '#1B1A17',
    backgroundSelected: '#2A2824',
    border: '#34312B',
    text: '#F3EEE3',
    textSecondary: '#A9A295',
    accent: '#D9541E',
    accentText: '#F07A4A',
    onAccent: '#FFFFFF',
    ink: '#F3EEE3',
    onInk: '#111111',
    income: '#7CC48A',
    warning: '#E0AE55',
    danger: '#F07A4A',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type Palette = { [K in ThemeColor]: string };
