import { NPT_OFFSET_MS } from '@/domain/dates';
import { parseAmountToMinor } from '@/domain/money';
import type { Direction } from '@/domain/types';

import { type BankParser, type ParseResult, normalizeBody, senderMatches } from './types';

/**
 * Nabil Bank (sender NABIL_ALERT) account alerts.
 *
 * Confirmed formats (user-supplied samples, 2026-12-07):
 *   Dear Customer, Your <acct> has been deposited by NPR <amt> on DD/MM/YYYY HH:mm:ss, Remarks: <text>
 *   Dear Customer, Your <acct> has been withdrawn by NPR <amt> on DD/MM/YYYY HH:mm:ss, Remarks: <text>
 *   followed by a "Download App: <url>" line.
 *
 * The number inside Remarks is NOT treated as a reference (meaning unconfirmed);
 * the whole remark is kept as the description. Anything else from the sender
 * is returned as needs-review: never guess.
 */
export const NABIL_PARSER_VERSION = 1;

const TRAILER_RE = /\s*Download App:\s*\S+\s*$/i;

const ALERT_RE =
  /^Dear Customer, Your (?<acct>\S+) has been (?<verb>deposited|withdrawn) by (?<cur>NPR) (?<amt>[\d,]+\.\d{2}) on (?<d>\d{2})\/(?<m>\d{2})\/(?<y>\d{4}) (?<H>\d{2}):(?<M>\d{2}):(?<S>\d{2}), Remarks:(?<remarks>.*)$/;

const VERB_DIRECTION: Record<string, Direction> = {
  deposited: 'income',
  withdrawn: 'expense',
};

/** Convert Kathmandu wall-clock components to UTC ms, or null if invalid (e.g. 31/02). */
export function nptToUtcMs(
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  s: number
): number | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) return null;
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  const check = new Date(wall);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return wall - NPT_OFFSET_MS;
}

export const nabilParser: BankParser = {
  version: NABIL_PARSER_VERSION,

  parse({ sender, body }, allowedSender): ParseResult {
    if (!senderMatches(sender, allowedSender)) {
      return { ok: false, status: 'rejected', reason: 'sender-mismatch' };
    }

    const text = normalizeBody(body).replace(TRAILER_RE, '');
    const m = ALERT_RE.exec(text);
    if (!m?.groups) {
      return { ok: false, status: 'needs-review', reason: 'unknown-format' };
    }
    const g = m.groups;

    const direction = VERB_DIRECTION[g.verb];
    if (!direction) {
      return { ok: false, status: 'needs-review', reason: 'unknown-direction' };
    }

    const amountMinor = parseAmountToMinor(g.amt);
    if (amountMinor === null) {
      return { ok: false, status: 'needs-review', reason: 'invalid-amount' };
    }

    const occurredAt = nptToUtcMs(+g.y, +g.m, +g.d, +g.H, +g.M, +g.S);
    if (occurredAt === null) {
      return { ok: false, status: 'needs-review', reason: 'invalid-date' };
    }

    const remarks = g.remarks.trim();

    return {
      ok: true,
      txn: {
        direction,
        amountMinor,
        currency: g.cur,
        occurredAt,
        accountMask: g.acct,
        description: remarks.length > 0 ? remarks : null,
        merchantOrCounterparty: null,
        reference: null,
        balanceAfterMinor: null,
      },
    };
  },
};
