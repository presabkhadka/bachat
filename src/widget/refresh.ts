import { db } from '@/db/client';
import { monthSummaryQuery, toMonthSummary } from '@/db/queries';
import { monthOf } from '@/domain/dates';
import { formatMinor } from '@/domain/money';

import SmsInbox from '../../modules/sms-inbox';

/** Push this month's totals to the home-screen widget (no-op without the native module). */
export function refreshWidget(now = Date.now()): void {
  if (!SmsInbox) return;
  const month = monthOf(now);
  const summary = toMonthSummary(monthSummaryQuery(db, month).get());
  const key = `${month.year}-${String(month.month).padStart(2, '0')}`;
  SmsInbox.updateWidget(formatMinor(summary.incomeMinor), formatMinor(summary.expenseMinor), key);
}
