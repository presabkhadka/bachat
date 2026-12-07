import { describe, expect, it } from 'vitest';

import { formatMinor, parseAmountToMinor } from './money';

describe('parseAmountToMinor', () => {
  it('parses grouped and plain amounts without floating point', () => {
    expect(parseAmountToMinor('2,500.00')).toBe(250000);
    expect(parseAmountToMinor('1275.00')).toBe(127500);
    expect(parseAmountToMinor('0.10')).toBe(10);
    // classic float trap: 0.1 + 0.2 style values stay exact
    expect(parseAmountToMinor('1,234,567.89')).toBe(123456789);
  });

  it('rejects zero, malformed and unsafe values', () => {
    for (const bad of ['0.00', '', 'abc', '1.5', '-1.00', '12,34.00', '99999999999999999.00']) {
      expect(parseAmountToMinor(bad)).toBeNull();
    }
  });
});

describe('formatMinor', () => {
  it('formats NPR', () => {
    expect(formatMinor(250000)).toBe('Rs 2,500.00');
    expect(formatMinor(5)).toBe('Rs 0.05');
    expect(formatMinor(-127500)).toBe('-Rs 1,275.00');
    expect(formatMinor(123456789)).toBe('Rs 1,234,567.89');
  });
});
