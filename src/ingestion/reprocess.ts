import { and, eq, lt, ne, or } from 'drizzle-orm';

import { rawMessages, transactions } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { nabilParser } from '@/parser/nabil';
import type { BankParser } from '@/parser/types';

import { setRawStatus, transactionValues } from './ingest';

export interface ReprocessDeps {
  allowedSender: string;
  newId: () => string;
  now: () => number;
  parser?: BankParser;
}

export interface ReprocessReport {
  examined: number;
  created: number;
  updated: number;
  stillNeedsReview: number;
}

/**
 * Re-run the parser over stored raw messages that need review or were parsed
 * by an older parser version.
 *
 * Rules:
 * - The unique source_message_id means a message never gets a second transaction.
 * - An existing transaction keeps category, description and counterparty when
 *   the user edited it; other parsed fields are refreshed.
 * - If the new parser fails on a message that already has a transaction, the
 *   transaction is kept and the raw message is flagged for review (never deleted).
 */
export function reprocessMessages(db: AppDb, deps: ReprocessDeps): ReprocessReport {
  const parser = deps.parser ?? nabilParser;
  const report: ReprocessReport = { examined: 0, created: 0, updated: 0, stillNeedsReview: 0 };

  const candidates = db
    .select()
    .from(rawMessages)
    .where(
      and(
        ne(rawMessages.status, 'imported'), // restored from CSV: no SMS to parse
        or(eq(rawMessages.status, 'needs-review'), lt(rawMessages.parserVersion, parser.version))
      )
    )
    .all();

  for (const raw of candidates) {
    report.examined++;
    db.transaction((tx) => {
      const now = deps.now();
      const result = parser.parse({ sender: raw.sender, body: raw.body }, deps.allowedSender);
      tx.update(rawMessages).set({ parserVersion: parser.version }).where(eq(rawMessages.id, raw.id)).run();

      if (!result.ok) {
        setRawStatus(tx, raw.id, result.status, result.reason, now);
        report.stillNeedsReview++;
        return;
      }

      const values = transactionValues(tx, result.txn);
      const existing = tx
        .select({ id: transactions.id, userEdited: transactions.userEdited })
        .from(transactions)
        .where(eq(transactions.sourceMessageId, raw.id))
        .get();

      if (existing) {
        const { categoryId, description, merchantOrCounterparty, ...parsedOnly } = values;
        tx.update(transactions)
          .set({
            ...parsedOnly,
            ...(existing.userEdited ? {} : { categoryId, description, merchantOrCounterparty }),
            updatedAt: now,
          })
          .where(eq(transactions.id, existing.id))
          .run();
        report.updated++;
      } else {
        tx.insert(transactions)
          .values({
            id: deps.newId(),
            ...values,
            sourceMessageId: raw.id,
            receivedAt: raw.receivedAt,
            createdAt: now,
            updatedAt: now,
          })
          .run();
        report.created++;
      }
      setRawStatus(tx, raw.id, 'parsed', null, now);
    });
  }
  return report;
}

export interface UserEdit {
  categoryId?: string | null;
  description?: string | null;
  merchantOrCounterparty?: string | null;
}

/** Apply a user correction and mark the transaction so reprocessing keeps it. */
export function editTransaction(db: AppDb, id: string, edit: UserEdit, now: number): void {
  db.update(transactions)
    .set({ ...edit, userEdited: true, updatedAt: now })
    .where(eq(transactions.id, id))
    .run();
}
