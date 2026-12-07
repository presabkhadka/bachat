import { randomUUID } from 'expo-crypto';
import { desc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet } from 'react-native';

import { EmptyState } from '@/components/screen';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { deleteRawMessages } from '@/data/actions';
import { db } from '@/db/client';
import { rawMessages } from '@/db/schema';
import { formatDateTime } from '@/domain/dates';
import { reprocessMessages } from '@/ingestion/reprocess';
import { refreshWidget } from '@/widget/refresh';

import SmsInbox from '../../modules/sms-inbox';

/**
 * Bank SMS the parser did not recognise. They are never imported silently;
 * new formats need confirmed samples and a parser update.
 */
export default function ReviewScreen() {
  const theme = useTheme();
  const { data } = useLiveQuery(
    db.select().from(rawMessages).where(eq(rawMessages.status, 'needs-review')).orderBy(desc(rawMessages.receivedAt))
  );
  const [shown, setShown] = useState<Set<string>>(new Set());

  const retry = () => {
    const report = reprocessMessages(db, {
      allowedSender: SmsInbox?.getSenderId() ?? 'NABIL_ALERT',
      newId: randomUUID,
      now: Date.now,
    });
    refreshWidget();
    Alert.alert('Parsing retried', `${report.created} imported, ${report.stillNeedsReview} still need review.`);
  };

  const discard = (id: string) =>
    Alert.alert('Discard this message?', 'It will not be imported.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => deleteRawMessages(db, [id]) },
    ]);

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen options={{ title: 'Needs review' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textSecondary">
          These bank messages did not match a known format, so they were not imported. If one should be a
          transaction, share a redacted copy so the parser can learn the format.
        </ThemedText>
        {data.length === 0 ? (
          <EmptyState title="Nothing to review" hint="All bank messages were recognised." />
        ) : (
          <>
            <Button label="Retry parsing all" size="sm" onPress={retry} />
            {data.map((m) => {
              const visible = shown.has(m.id);
              return (
                <ThemedView
                  key={m.id}
                  type="backgroundElement"
                  style={[styles.card, { borderColor: theme.border }]}>
                  <ThemedText type="smallBold">{formatDateTime(m.receivedAt)}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {`Reason: ${m.parseError ?? 'unknown'}`}
                  </ThemedText>
                  {visible ? (
                    <ThemedText type="code" selectable style={[styles.sms, { backgroundColor: theme.backgroundSelected }]}>
                      {m.body}
                    </ThemedText>
                  ) : null}
                  <ThemedView type="backgroundElement" style={styles.actions}>
                    <Pressable
                      hitSlop={8}
                      onPress={() =>
                        setShown((s) => {
                          const next = new Set(s);
                          if (visible) next.delete(m.id);
                          else next.add(m.id);
                          return next;
                        })
                      }>
                      <ThemedText type="linkPrimary">{visible ? 'Hide SMS' : 'Show SMS'}</ThemedText>
                    </Pressable>
                    <Pressable hitSlop={8} onPress={() => discard(m.id)}>
                      <ThemedText type="linkPrimary" style={{ color: theme.danger }}>
                        Discard
                      </ThemedText>
                    </Pressable>
                  </ThemedView>
                </ThemedView>
              );
            })}
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  card: { borderRadius: Radius.panel, borderWidth: StyleSheet.hairlineWidth, padding: 18, gap: Spacing.two },
  sms: { borderRadius: Radius.input, padding: 12 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
});
