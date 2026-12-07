import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { db } from '@/db/client';
import { formatIsoNpt } from '@/domain/dates';

import { transactionsCsv } from './actions';

/**
 * Write all transactions to a CSV in the app's cache and open the share sheet.
 * The user picks where it goes (Files, Drive, email...); nothing is uploaded
 * by the app itself. The temp file is replaced on each export.
 */
export async function exportTransactionsCsv(): Promise<void> {
  const stamp = formatIsoNpt(Date.now()).slice(0, 10);
  const file = new File(Paths.cache, `transactions-${stamp}.csv`);
  file.create({ overwrite: true });
  file.writeSync(transactionsCsv(db));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export transactions',
  });
}
