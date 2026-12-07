import { asc, eq, inArray, sql } from 'drizzle-orm';

import { categories, rawMessages, transactions } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { formatIsoNpt } from '@/domain/dates';

// ---------------------------------------------------------------- transactions

/**
 * Delete a transaction together with its source SMS (cascade). Deleting only
 * the transaction would let a future parser upgrade re-create it.
 */
export function deleteTransaction(db: AppDb, id: string): void {
  const row = db
    .select({ raw: transactions.sourceMessageId })
    .from(transactions)
    .where(eq(transactions.id, id))
    .get();
  if (!row) return;
  db.delete(rawMessages).where(eq(rawMessages.id, row.raw)).run();
}

/** Remove every stored SMS and transaction. Categories and rules are kept. */
export function deleteAllData(db: AppDb): void {
  db.transaction((tx) => {
    tx.delete(transactions).run();
    tx.delete(rawMessages).run();
  });
}

/** Discard unrecognised messages the user has looked at. */
export function deleteRawMessages(db: AppDb, ids: string[]): void {
  if (ids.length) db.delete(rawMessages).where(inArray(rawMessages.id, ids)).run();
}

// ---------------------------------------------------------------- categories

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'category';

export function addCategory(db: AppDb, name: string, now: number): string {
  const clean = name.trim();
  if (!clean) throw new Error('Name is required');
  const base = slug(clean);
  const taken = new Set(db.select({ id: categories.id }).from(categories).all().map((c) => c.id));
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  const maxOrder = db.select({ m: sql<number>`coalesce(max(${categories.sortOrder}), -1)` }).from(categories).get();
  db.insert(categories)
    .values({ id, name: clean, sortOrder: Number(maxOrder?.m ?? -1) + 1, createdAt: now })
    .run();
  return id;
}

export function renameCategory(db: AppDb, id: string, name: string): void {
  const clean = name.trim();
  if (!clean) throw new Error('Name is required');
  db.update(categories).set({ name: clean }).where(eq(categories.id, id)).run();
}

/** Transactions in the category become uncategorized (FK on delete set null). */
export function deleteCategory(db: AppDb, id: string): void {
  db.delete(categories).where(eq(categories.id, id)).run();
}

export function listCategories(db: AppDb) {
  return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
}

// ---------------------------------------------------------------- CSV

export const CSV_HEADER = [
  'date_npt',
  'direction',
  'amount',
  'currency',
  'category',
  'description',
  'counterparty',
  'account',
] as const;

function csvCell(value: string | null): string {
  if (value === null || value === '') return '';
  // Neutralise spreadsheet formulas, then quote when needed.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Plain decimal from minor units, e.g. 127500 -> "1275.00" (no float math). */
function decimal(minor: number): string {
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, '0')}`;
}

/** All transactions as CSV, oldest first. Raw SMS bodies are not included. */
export function transactionsCsv(db: AppDb): string {
  const rows = db
    .select({
      at: sql<number>`coalesce(${transactions.occurredAt}, ${transactions.receivedAt})`,
      direction: transactions.direction,
      amountMinor: transactions.amountMinor,
      currency: transactions.currency,
      category: categories.name,
      description: transactions.description,
      counterparty: transactions.merchantOrCounterparty,
      account: transactions.accountMask,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .orderBy(sql`coalesce(${transactions.occurredAt}, ${transactions.receivedAt})`)
    .all();

  const lines = rows.map((r) =>
    [
      formatIsoNpt(Number(r.at)),
      r.direction,
      decimal(r.amountMinor),
      r.currency,
      r.category,
      r.description,
      r.counterparty,
      r.account,
    ]
      .map((v) => csvCell(v))
      .join(',')
  );
  return [CSV_HEADER.join(','), ...lines].join('\n') + '\n';
}
