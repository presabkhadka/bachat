import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { Direction, RawMessageStatus } from '@/domain/types';

/** All timestamps are integer UTC epoch milliseconds. */

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(), // stable slug, e.g. "food"
  name: text('name').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull(),
});

/** User-editable default mapping: description prefix -> category. */
export const categoryRules = sqliteTable('category_rules', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  matchPrefix: text('match_prefix').notNull().unique(),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'cascade' }),
});

/** Every candidate SMS from the bank sender, kept for audit and reprocessing. */
export const rawMessages = sqliteTable(
  'raw_messages',
  {
    id: text('id').primaryKey(),
    sender: text('sender').notNull(),
    body: text('body').notNull(),
    receivedAt: integer('received_at').notNull(),
    /** sender + normalized body; byte-identical redeliveries collide here. */
    dedupKey: text('dedup_key').notNull(),
    status: text('status').$type<RawMessageStatus>().notNull(),
    parseError: text('parse_error'),
    parserVersion: integer('parser_version').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [uniqueIndex('raw_messages_dedup_key_uq').on(t.dedupKey), index('raw_messages_status_idx').on(t.status)]
);

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    direction: text('direction').$type<Direction>().notNull(),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull(),
    merchantOrCounterparty: text('merchant_or_counterparty'),
    description: text('description'),
    categoryId: text('category_id').references(() => categories.id, { onDelete: 'set null' }),
    occurredAt: integer('occurred_at'),
    receivedAt: integer('received_at').notNull(),
    reference: text('reference'),
    balanceAfterMinor: integer('balance_after_minor'),
    accountMask: text('account_mask'),
    sourceMessageId: text('source_message_id')
      .notNull()
      .references(() => rawMessages.id, { onDelete: 'cascade' }),
    /** Set when the user changes category/description/counterparty; reprocessing keeps those. */
    userEdited: integer('user_edited', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('transactions_source_message_uq').on(t.sourceMessageId),
    index('transactions_occurred_at_idx').on(t.occurredAt),
    index('transactions_category_idx').on(t.categoryId),
    check('transactions_amount_positive', sql`${t.amountMinor} > 0`),
    check('transactions_direction_valid', sql`${t.direction} in ('income', 'expense')`),
  ]
);

export type Category = typeof categories.$inferSelect;
export type RawMessage = typeof rawMessages.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
