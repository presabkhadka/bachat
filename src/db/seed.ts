import { categories, categoryRules } from './schema';
import type { AppDb } from './types';

export const DEFAULT_CATEGORIES: { id: string; name: string }[] = [
  { id: 'food', name: 'Food' },
  { id: 'groceries', name: 'Groceries' },
  { id: 'transport', name: 'Transport' },
  { id: 'shopping', name: 'Shopping' },
  { id: 'bills', name: 'Bills and utilities' },
  { id: 'health', name: 'Health' },
  { id: 'entertainment', name: 'Entertainment' },
  { id: 'transfers', name: 'Transfers' },
  { id: 'income', name: 'Salary / income' },
  { id: 'other', name: 'Other' },
];

/** Starting rules only; the user can edit or delete them. */
export const DEFAULT_RULES: { matchPrefix: string; categoryId: string }[] = [
  { matchPrefix: 'FON:IBFT', categoryId: 'transfers' },
];

/**
 * Seed defaults on first run only (empty categories table), so categories or
 * rules the user deletes later do not come back.
 */
export function seedDefaults(db: AppDb, now: number): void {
  db.transaction((tx) => {
    const existing = tx.select({ id: categories.id }).from(categories).limit(1).all();
    if (existing.length > 0) return;
    tx.insert(categories)
      .values(DEFAULT_CATEGORIES.map((c, i) => ({ ...c, sortOrder: i, createdAt: now })))
      .run();
    tx.insert(categoryRules).values(DEFAULT_RULES).run();
  });
}
