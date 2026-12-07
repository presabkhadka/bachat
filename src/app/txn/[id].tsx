import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MoneyColors, Spacing } from '@/constants/theme';
import { deleteTransaction, listCategories } from '@/data/actions';
import { db } from '@/db/client';
import { rawMessages, transactions } from '@/db/schema';
import { formatDateTime } from '@/domain/dates';
import { formatMinor } from '@/domain/money';
import { useTheme } from '@/hooks/use-theme';
import { editTransaction } from '@/ingestion/reprocess';
import { refreshWidget } from '@/widget/refresh';

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useLiveQuery(db.select().from(transactions).where(eq(transactions.id, id)), [id]);
  const txn = data[0];

  if (!txn) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Transaction' }} />
        <ThemedText type="small" themeColor="textSecondary">
          This transaction no longer exists.
        </ThemedText>
      </ThemedView>
    );
  }
  // Remount the editor when a different transaction is shown.
  return <Editor key={txn.id} txn={txn} />;
}

function Editor({ txn }: { txn: typeof transactions.$inferSelect }) {
  const theme = useTheme();
  const { data: cats } = useLiveQuery(listCategories(db));
  const [categoryId, setCategoryId] = useState(txn.categoryId);
  const [description, setDescription] = useState(txn.description ?? '');
  const [counterparty, setCounterparty] = useState(txn.merchantOrCounterparty ?? '');
  const [source, setSource] = useState<string | null>(null);

  const income = txn.direction === 'income';
  const dirty =
    categoryId !== txn.categoryId ||
    description.trim() !== (txn.description ?? '') ||
    counterparty.trim() !== (txn.merchantOrCounterparty ?? '');

  const save = () => {
    editTransaction(
      db,
      txn.id,
      {
        categoryId,
        description: description.trim() || null,
        merchantOrCounterparty: counterparty.trim() || null,
      },
      Date.now()
    );
    router.back();
  };

  const remove = () =>
    Alert.alert('Delete transaction?', 'This also deletes the stored bank SMS. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteTransaction(db, txn.id);
          refreshWidget();
          router.back();
        },
      },
    ]);

  const toggleSource = () => {
    if (source !== null) return setSource(null);
    const raw = db.select({ body: rawMessages.body }).from(rawMessages).where(eq(rawMessages.id, txn.sourceMessageId)).get();
    setSource(raw?.body ?? '');
  };

  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.backgroundSelected }];

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen options={{ title: income ? 'Income' : 'Expense' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <ThemedText type="subtitle" style={{ color: income ? MoneyColors.income : MoneyColors.expense }}>
            {`${income ? '+' : '−'}${formatMinor(txn.amountMinor)}`}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {txn.occurredAt ? formatDateTime(txn.occurredAt) : `Received ${formatDateTime(txn.receivedAt)}`}
            {txn.accountMask ? ` · ${txn.accountMask}` : ''}
          </ThemedText>
        </View>

        <Field label="Category">
          <View style={styles.chips}>
            <Chip label="Uncategorized" active={categoryId === null} onPress={() => setCategoryId(null)} />
            {cats.map((c) => (
              <Chip key={c.id} label={c.name} active={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
            ))}
          </View>
        </Field>

        <Field label="Description">
          <TextInput value={description} onChangeText={setDescription} style={inputStyle} placeholder="e.g. Lunch" placeholderTextColor={theme.textSecondary} />
        </Field>

        <Field label="Merchant / person">
          <TextInput value={counterparty} onChangeText={setCounterparty} style={inputStyle} placeholder="Optional" placeholderTextColor={theme.textSecondary} />
        </Field>

        {txn.userEdited ? (
          <ThemedText type="small" themeColor="textSecondary">
            Edited by you. Parser updates keep your category, description and merchant.
          </ThemedText>
        ) : null}

        <Pressable onPress={save} disabled={!dirty} style={[styles.button, { backgroundColor: theme.text, opacity: dirty ? 1 : 0.4 }]}>
          <ThemedText type="smallBold" style={{ color: theme.background }}>
            Save changes
          </ThemedText>
        </Pressable>

        <ThemedView type="backgroundElement" style={styles.card}>
          <Pressable onPress={toggleSource} hitSlop={8}>
            <ThemedText type="linkPrimary">{source === null ? 'Show original SMS' : 'Hide original SMS'}</ThemedText>
          </Pressable>
          {source !== null ? (
            <ThemedText type="small" selectable>
              {source}
            </ThemedText>
          ) : null}
        </ThemedView>

        <Pressable onPress={remove} hitSlop={8}>
          <ThemedText type="small" style={{ color: MoneyColors.expense }}>
            Delete transaction
          </ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: Spacing.three, gap: Spacing.four, paddingBottom: Spacing.six },
  hero: { gap: Spacing.one },
  field: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: Spacing.two, paddingVertical: Spacing.two, fontSize: 16 },
  button: { borderRadius: 12, paddingVertical: Spacing.three, alignItems: 'center' },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
});
