/**
 * Money is always handled as integer minor units (paisa for NPR).
 * Never use floating point as the source of truth for amounts.
 */

// Integer part: plain digits, Western grouping (1,234,567) or South Asian
// grouping (12,34,567). The last group is always 3 digits.
const AMOUNT_RE = /^(\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})\.(\d{2})$/;

/**
 * Parse a bank-formatted decimal amount such as "2,500.00" or "1,23,456.78"
 * into integer minor units. Returns null for anything that is not a
 * well-formed, positive, safe amount.
 */
export function parseAmountToMinor(text: string): number | null {
  const m = AMOUNT_RE.exec(text.trim());
  if (!m) return null;
  const major = Number(m[1].replace(/,/g, ''));
  const minor = Number(m[2]);
  if (!Number.isSafeInteger(major)) return null;
  const total = major * 100 + minor;
  if (!Number.isSafeInteger(total) || total <= 0) return null;
  return total;
}

/** Format minor units as "Rs 1,275.00" (negative values get a leading minus). */
export function formatMinor(minor: number, currency = 'NPR'): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const major = Math.floor(abs / 100).toString();
  const cents = (abs % 100).toString().padStart(2, '0');
  const grouped = major.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const symbol = currency === 'NPR' ? 'Rs' : currency;
  return `${sign}${symbol} ${grouped}.${cents}`;
}
