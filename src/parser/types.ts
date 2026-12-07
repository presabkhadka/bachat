import type { ParsedTransaction } from '@/domain/types';

export interface SmsInput {
  sender: string;
  body: string;
}

export type ParseResult =
  | { ok: true; txn: ParsedTransaction }
  | { ok: false; status: 'needs-review' | 'rejected'; reason: string };

export interface BankParser {
  /** Bump whenever parsing rules change so stored messages can be reprocessed. */
  readonly version: number;
  parse(input: SmsInput, allowedSender: string): ParseResult;
}

/** Collapse all whitespace runs (including newlines) to single spaces and trim. */
export function normalizeBody(body: string): string {
  return body.replace(/\s+/g, ' ').trim();
}

export function senderMatches(sender: string, allowed: string): boolean {
  return sender.trim().toUpperCase() === allowed.trim().toUpperCase();
}
