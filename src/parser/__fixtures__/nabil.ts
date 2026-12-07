/**
 * Redacted fixtures from user-supplied NABIL_ALERT samples (2026-12-07).
 * The account number is the bank's own mask; keep real numbers out of this file.
 */
export const SENDER = 'NABIL_ALERT';

export const DEPOSIT_IBFT =
  'Dear Customer, Your 123##45678 has been deposited by NPR 2,500.00 on 06/12/2026 10:15:30, Remarks: FON:IBFT:100000001\nDownload App: https://rebrand.ly/nBank';

export const WITHDRAW_QR =
  'Dear Customer, Your 123##45678 has been withdrawn by NPR 1,275.00 on 06/12/2026 14:20:45, Remarks: MPAY FPQR,10000002\nDownload App: https://rebrand.ly/nBank';

/** Build a synthetic alert in the confirmed template (for edge-case tests only). */
export function alert(opts: {
  verb?: string;
  amount?: string;
  date?: string;
  time?: string;
  remarks?: string;
  trailer?: boolean;
}): string {
  const {
    verb = 'withdrawn',
    amount = '100.00',
    date = '01/01/2027',
    time = '10:00:00',
    remarks = 'TEST',
    trailer = true,
  } = opts;
  const main = `Dear Customer, Your 123##45678 has been ${verb} by NPR ${amount} on ${date} ${time}, Remarks: ${remarks}`;
  return trailer ? `${main}\nDownload App: https://rebrand.ly/nBank` : main;
}
