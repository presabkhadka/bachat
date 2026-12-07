import { describe, expect, it } from 'vitest';

import { Colors, type ThemeColor } from './colors';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Text roles must reach WCAG AA (4.5:1) on every surface they are drawn on.
const TEXT_ON_SURFACES: [ThemeColor, ThemeColor][] = [
  ['text', 'background'],
  ['text', 'backgroundElement'],
  ['textSecondary', 'background'],
  ['textSecondary', 'backgroundElement'],
  ['accentText', 'background'],
  ['accentText', 'backgroundElement'],
  ['income', 'background'],
  ['income', 'backgroundElement'],
  ['warning', 'backgroundElement'],
  ['danger', 'backgroundElement'],
  ['onInk', 'ink'],
];

describe.each(['light', 'dark'] as const)('%s palette', (scheme) => {
  const palette = Colors[scheme];

  it.each(TEXT_ON_SURFACES)('%s on %s is readable', (fg, bg) => {
    expect(contrast(palette[fg], palette[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('labels on the accent fill reach large-text contrast', () => {
    // The orange "Out" card and accent buttons use bold text at 14px and up.
    expect(contrast(palette.onAccent, palette.accent)).toBeGreaterThanOrEqual(3);
  });
});
