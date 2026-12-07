import { describe, expect, it } from 'vitest';

import { DEPOSIT_IBFT, SENDER, WITHDRAW_QR, alert } from './__fixtures__/nabil';
import { nabilParser, nptToUtcMs } from './nabil';

const parse = (body: string, sender = SENDER) => nabilParser.parse({ sender, body }, SENDER);

describe('nabil parser: confirmed samples', () => {
  it('parses the IBFT deposit as income with every field', () => {
    expect(parse(DEPOSIT_IBFT)).toEqual({
      ok: true,
      txn: {
        direction: 'income',
        amountMinor: 250000,
        currency: 'NPR',
        occurredAt: Date.UTC(2026, 11, 6, 4, 30, 30), // 10:15:30 NPT
        accountMask: '123##45678',
        description: 'FON:IBFT:100000001',
        merchantOrCounterparty: null,
        reference: null,
        balanceAfterMinor: null,
      },
    });
  });

  it('parses the QR withdrawal as expense with every field', () => {
    expect(parse(WITHDRAW_QR)).toEqual({
      ok: true,
      txn: {
        direction: 'expense',
        amountMinor: 127500,
        currency: 'NPR',
        occurredAt: Date.UTC(2026, 11, 6, 8, 35, 45), // 14:20:45 NPT
        accountMask: '123##45678',
        description: 'MPAY FPQR,10000002',
        merchantOrCounterparty: null,
        reference: null,
        balanceAfterMinor: null,
      },
    });
  });
});

describe('nabil parser: amounts', () => {
  it.each([
    ['1.00', 100],
    ['0.50', 50],
    ['999.99', 99999],
    ['123,456.78', 12345678],
    ['1,23,456.78', 12345678],
    ['1,000,000.00', 100000000],
  ])('%s -> %d paisa', (amount, minor) => {
    const r = parse(alert({ amount }));
    expect(r.ok && r.txn.amountMinor).toBe(minor);
  });

  it.each(['0.00', '1,0.00', '1000,00.00', ',100.00', '100.0', '100'])(
    'flags malformed or zero amount %s for review',
    (amount) => {
      expect(parse(alert({ amount }))).toMatchObject({ ok: false, status: 'needs-review' });
    }
  );

  it('does not take the remarks number as the amount', () => {
    const r = parse(alert({ amount: '50.00', remarks: 'FON:IBFT:999999999' }));
    expect(r.ok && r.txn.amountMinor).toBe(5000);
  });
});

describe('nabil parser: dates', () => {
  it('reads DD/MM/YYYY (not MM/DD)', () => {
    const r = parse(alert({ date: '13/01/2027', time: '00:00:00' }));
    expect(r.ok && r.txn.occurredAt).toBe(Date.UTC(2027, 0, 12, 18, 15, 0));
  });

  it.each(['32/01/2027', '01/13/2027', '31/02/2027', '00/01/2027'])(
    'flags impossible date %s',
    (date) => {
      expect(parse(alert({ date }))).toMatchObject({ ok: false, reason: 'invalid-date' });
    }
  );

  it('flags impossible time', () => {
    expect(parse(alert({ time: '24:00:00' }))).toMatchObject({ reason: 'invalid-date' });
  });

  it('handles the NPT day boundary', () => {
    expect(nptToUtcMs(2027, 1, 1, 5, 44, 59)).toBe(Date.UTC(2026, 11, 31, 23, 59, 59));
  });
});

describe('nabil parser: structure and robustness', () => {
  it('rejects other senders', () => {
    expect(parse(DEPOSIT_IBFT, 'NABIL')).toEqual({
      ok: false,
      status: 'rejected',
      reason: 'sender-mismatch',
    });
  });

  it('matches the sender case-insensitively', () => {
    expect(parse(DEPOSIT_IBFT, 'nabil_alert').ok).toBe(true);
  });

  it('parses without the Download App trailer', () => {
    expect(parse(alert({ trailer: false })).ok).toBe(true);
  });

  it('tolerates extra whitespace and line breaks (multipart joins)', () => {
    const messy = DEPOSIT_IBFT.replace('has been', 'has\n been').replace(', Remarks', ',  Remarks');
    const r = parse(messy);
    expect(r.ok && r.txn.amountMinor).toBe(250000);
  });

  it('keeps empty remarks as null description', () => {
    const r = parse(alert({ remarks: '' }));
    expect(r.ok && r.txn.description).toBeNull();
  });

  it.each([
    ['unknown verb', alert({ verb: 'reversed' })],
    ['OTP', 'Your OTP for Nabil Mobile Banking is 123456. Do not share it with anyone.'],
    ['promo', 'Dear Customer, enjoy 10% cashback on QR payments. Download App: https://rebrand.ly/nBank'],
    ['balance-style', 'Dear Customer, Your 123##45678 balance is NPR 5,000.00 as of 06/12/2026'],
    ['different currency', alert({}).replace('NPR', 'USD')],
    ['empty', ''],
  ])('sends %s to needs-review', (_label, body) => {
    expect(parse(body)).toMatchObject({ ok: false, status: 'needs-review' });
  });
});
