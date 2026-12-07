/** Nepal Standard Time: fixed UTC+05:45, no DST. Months are bucketed in NPT. */
export const NPT_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;

export interface MonthKey {
  year: number;
  /** 1-12 */
  month: number;
}

export function monthOf(utcMs: number): MonthKey {
  const d = new Date(utcMs + NPT_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

/** [start, end) of a month in NPT, as UTC epoch ms. */
export function monthRange({ year, month }: MonthKey): { start: number; end: number } {
  return {
    start: Date.UTC(year, month - 1, 1) - NPT_OFFSET_MS,
    end: Date.UTC(year, month, 1) - NPT_OFFSET_MS,
  };
}

export function shiftMonth({ year, month }: MonthKey, delta: number): MonthKey {
  const idx = year * 12 + (month - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatMonth({ year, month }: MonthKey): string {
  return `${MONTHS[month - 1]} ${year}`;
}
