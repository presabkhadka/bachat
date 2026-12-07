import * as DocumentPicker from 'expo-document-picker';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { db } from '@/db/client';
import { formatIsoNpt } from '@/domain/dates';

import { transactionsCsv } from './actions';
import { type ImportReport, importTransactionsCsv } from './import';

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

/**
 * Let the user pick a CSV made by Export CSV and restore it. Returns null if
 * the picker was cancelled. The picked file's cached copy is removed afterwards.
 */
export async function pickAndImportCsv(): Promise<ImportReport | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/csv', 'application/vnd.ms-excel'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;

  const file = new File(result.assets[0].uri);
  try {
    const text = await file.text();
    return importTransactionsCsv(db, text, { newId: randomUUID, now: Date.now });
  } finally {
    try {
      file.delete();
    } catch {
      // cache copy already gone
    }
  }
}
