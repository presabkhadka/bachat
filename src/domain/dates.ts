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

const pad = (n: number) => String(n).padStart(2, '0');

/** "06 Dec 2026, 10:15" in Nepal time. */
export function formatDateTime(utcMs: number): string {
  const d = new Date(utcMs + NPT_OFFSET_MS);
  return `${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "06 Dec" in Nepal time. */
export function formatDayMonth(utcMs: number): string {
  const d = new Date(utcMs + NPT_OFFSET_MS);
  return `${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]}`;
}

/** ISO-like local Nepal timestamp for exports: "2026-12-06 10:15:30". */
export function formatIsoNpt(utcMs: number): string {
  const d = new Date(utcMs + NPT_OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}
