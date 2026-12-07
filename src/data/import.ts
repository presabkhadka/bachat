import { and, eq, sql } from 'drizzle-orm';

import { categories, rawMessages, transactions } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { NPT_OFFSET_MS } from '@/domain/dates';
import { parseAmountToMinor } from '@/domain/money';
import type { Direction } from '@/domain/types';

import { CSV_HEADER, addCategory } from './actions';

export interface ImportDeps {
  newId: () => string;
  now: () => number;
}

export interface ImportReport {
  imported: number;
  duplicates: number;
  categoriesCreated: string[];
  /** 1-based CSV line numbers with a short reason. */
  errors: { line: number; reason: string }[];
}

/** RFC 4180-style parser: quoted fields, doubled quotes, CRLF/LF, newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"' && field === '') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Undo the export's formula guard ("'=..." -> "=..."). */
const unguard = (v: string) => (/^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v);
const orNull = (v: string | undefined) => (v && v.trim() !== '' ? unguard(v.trim()) : null);

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

/** "2026-12-06 10:15:30" (Nepal time, as exported) -> UTC ms, or null. */
export function parseNptTimestamp(text: string): number | null {
  const m = DATE_RE.exec(text.trim());
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || h > 23 || mi > 59 || s > 59) return null;
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  if (new Date(wall).getUTCDate() !== d) return null;
  return wall - NPT_OFFSET_MS;
}

/**
 * Restore transactions from a CSV produced by Export CSV.
 * - Only that exact header is accepted.
 * - Each row becomes a transaction plus a placeholder source row (status
 *   'imported') so the schema's audit link and dedup still apply.
 * - Safe to run twice: rows already imported, or matching an existing
 *   transaction (same time, direction and amount), are skipped.
 * - Missing categories are created; categories and descriptions count as user edits.
 */
export function importTransactionsCsv(db: AppDb, text: string, deps: ImportDeps): ImportReport {
  const report: ImportReport = { imported: 0, duplicates: 0, categoriesCreated: [], errors: [] };
  const rows = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ''));
  if (rows.length === 0 || rows[0].join(',') !== CSV_HEADER.join(',')) {
    report.errors.push({ line: 1, reason: 'Not a Bachat/Expenses CSV export (header does not match)' });
    return report;
  }

  const catByName = new Map(
    db.select().from(categories).all().map((c) => [c.name.toLowerCase(), c.id] as const)
  );

  rows.slice(1).forEach((cells, i) => {
    const line = i + 2;
    if (cells.length !== CSV_HEADER.length) {
      report.errors.push({ line, reason: `Expected ${CSV_HEADER.length} columns, got ${cells.length}` });
      return;
    }
    const [date, direction, amount, currency, category, description, counterparty, account] = cells;

    const occurredAt = parseNptTimestamp(date);
    if (occurredAt === null) {
      report.errors.push({ line, reason: 'Invalid date' });
      return;
    }
    if (direction !== 'income' && direction !== 'expense') {
      report.errors.push({ line, reason: 'Direction must be income or expense' });
      return;
    }
    const amountMinor = parseAmountToMinor(amount);
    if (amountMinor === null) {
      report.errors.push({ line, reason: 'Invalid amount' });
      return;
    }

    db.transaction((tx) => {
      // Already present (from an earlier import or captured from SMS)?
      const existing = tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          and(
            eq(sql`coalesce(${transactions.occurredAt}, ${transactions.receivedAt})`, occurredAt),
            eq(transactions.direction, direction as Direction),
            eq(transactions.amountMinor, amountMinor)
          )
        )
        .get();
      if (existing) {
        report.duplicates++;
        return;
      }

      let categoryId: string | null = null;
      const catName = orNull(category);
      if (catName) {
        categoryId = catByName.get(catName.toLowerCase()) ?? null;
        if (!categoryId) {
          categoryId = addCategory(tx, catName, deps.now());
          catByName.set(catName.toLowerCase(), categoryId);
          report.categoriesCreated.push(catName);
        }
      }

      const now = deps.now();
      const rawId = deps.newId();
      const inserted = tx
        .insert(rawMessages)
        .values({
          id: rawId,
          sender: 'CSV import',
          body: `Imported from CSV: ${cells.join(',')}`,
          receivedAt: occurredAt,
          dedupKey: `CSV IMPORT\n${date}|${direction}|${amountMinor}|${description}|${counterparty}`,
          status: 'imported',
          parserVersion: 0,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing()
        .returning({ id: rawMessages.id })
        .all();
      if (inserted.length === 0) {
        report.duplicates++;
        return;
      }

      tx.insert(transactions)
        .values({
          id: deps.newId(),
          direction: direction as Direction,
          amountMinor,
          currency: orNull(currency) ?? 'NPR',
          occurredAt,
          receivedAt: occurredAt,
          description: orNull(description),
          merchantOrCounterparty: orNull(counterparty),
          accountMask: orNull(account),
          categoryId,
          sourceMessageId: rawId,
          userEdited: true,
          createdAt: now,
          updatedAt: now,
        })
        .run();
      report.imported++;
    });
  });

  return report;
}
