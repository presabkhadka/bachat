import { eq } from 'drizzle-orm';

import { categoryRules, rawMessages, transactions } from '@/db/schema';
import type { AppDb } from '@/db/types';
import type { ParsedTransaction, RawMessageStatus } from '@/domain/types';
import { nabilParser } from '@/parser/nabil';
import { type BankParser, normalizeBody, senderMatches } from '@/parser/types';

/** One SMS handed over from the native inbox (or a test). */
export interface IncomingSms {
  /** Native inbox row id, acknowledged after the message is committed. */
  nativeId?: number;
  sender: string;
  body: string;
  receivedAt: number;
}

export interface IngestDeps {
  allowedSender: string;
  newId: () => string;
  now: () => number;
  parser?: BankParser;
}

export type IngestOutcome =
  | { kind: 'imported'; rawId: string; transactionId: string }
  | { kind: 'needs-review'; rawId: string; reason: string }
  | { kind: 'duplicate' }
  | { kind: 'ignored'; reason: string };

export interface IngestReport {
  outcomes: IngestOutcome[];
  /** Native ids that are now safely in SQLite (or deliberately dropped) and can be deleted. */
  ackIds: number[];
}

export function dedupKey(sender: string, body: string): string {
  return `${sender.trim().toUpperCase()}\n${normalizeBody(body)}`;
}

/** First rule whose prefix starts the description (case-insensitive), else null. */
export function resolveCategory(db: AppDb, description: string | null): string | null {
  if (!description) return null;
  const desc = description.toUpperCase();
  const rules = db.select().from(categoryRules).all();
  // Longest prefix wins, so a specific rule beats a general one.
  rules.sort((a, b) => b.matchPrefix.length - a.matchPrefix.length);
  return rules.find((r) => desc.startsWith(r.matchPrefix.toUpperCase()))?.categoryId ?? null;
}

export function transactionValues(
  db: AppDb,
  txn: ParsedTransaction
): Omit<typeof transactions.$inferInsert, 'id' | 'sourceMessageId' | 'receivedAt' | 'createdAt' | 'updatedAt'> {
  return {
    direction: txn.direction,
    amountMinor: txn.amountMinor,
    currency: txn.currency,
    occurredAt: txn.occurredAt,
    accountMask: txn.accountMask,
    description: txn.description,
    merchantOrCounterparty: txn.merchantOrCounterparty,
    reference: txn.reference,
    balanceAfterMinor: txn.balanceAfterMinor,
    categoryId: resolveCategory(db, txn.description),
  };
}

/**
 * Idempotently ingest SMS: each message is stored and parsed in its own
 * transaction. Redelivered/replayed messages hit the dedup_key unique index
 * and are skipped. Callers must ack native rows only after this returns.
 */
export function ingestMessages(db: AppDb, messages: IncomingSms[], deps: IngestDeps): IngestReport {
  const parser = deps.parser ?? nabilParser;
  const outcomes: IngestOutcome[] = [];
  const ackIds: number[] = [];

  for (const msg of messages) {
    const outcome = ingestOne(db, msg, deps, parser);
    outcomes.push(outcome);
    if (msg.nativeId !== undefined) ackIds.push(msg.nativeId);
  }
  return { outcomes, ackIds };
}

function ingestOne(db: AppDb, msg: IncomingSms, deps: IngestDeps, parser: BankParser): IngestOutcome {
  // Defence in depth: the native receiver already filters by sender.
  if (!senderMatches(msg.sender, deps.allowedSender)) {
    return { kind: 'ignored', reason: 'sender-mismatch' };
  }

  return db.transaction((tx) => {
    const now = deps.now();
    const rawId = deps.newId();
    const inserted = tx
      .insert(rawMessages)
      .values({
        id: rawId,
        sender: msg.sender,
        body: msg.body,
        receivedAt: msg.receivedAt,
        dedupKey: dedupKey(msg.sender, msg.body),
        status: 'pending',
        parserVersion: parser.version,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .returning({ id: rawMessages.id })
      .all();

    if (inserted.length === 0) return { kind: 'duplicate' } as const;

    const result = parser.parse({ sender: msg.sender, body: msg.body }, deps.allowedSender);

    if (!result.ok) {
      setRawStatus(tx, rawId, result.status, result.reason, now);
      return { kind: 'needs-review', rawId, reason: result.reason } as const;
    }

    const transactionId = deps.newId();
    tx.insert(transactions)
      .values({
        id: transactionId,
        ...transactionValues(tx, result.txn),
        sourceMessageId: rawId,
        receivedAt: msg.receivedAt,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    setRawStatus(tx, rawId, 'parsed', null, now);
    return { kind: 'imported', rawId, transactionId } as const;
  });
}

export function setRawStatus(
  db: AppDb,
  rawId: string,
  status: RawMessageStatus,
  parseError: string | null,
  now: number
): void {
  db.update(rawMessages).set({ status, parseError, updatedAt: now }).where(eq(rawMessages.id, rawId)).run();
}
