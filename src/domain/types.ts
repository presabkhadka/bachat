export type Direction = 'income' | 'expense';

/** 'imported' marks rows restored from a CSV export: there is no SMS to re-parse. */
export type RawMessageStatus = 'pending' | 'parsed' | 'needs-review' | 'rejected' | 'imported';

/** Output of a bank parser: only fields actually present in the SMS are set. */
export interface ParsedTransaction {
  direction: Direction;
  amountMinor: number;
  currency: string;
  /** UTC epoch ms; null if the SMS carried no usable date. */
  occurredAt: number | null;
  accountMask: string | null;
  description: string | null;
  merchantOrCounterparty: string | null;
  reference: string | null;
  balanceAfterMinor: number | null;
}
