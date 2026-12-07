import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { type ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

import migrations from '../../drizzle/migrations';
import { db } from './client';
import { seedDefaults } from './seed';

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

/** Runs migrations + first-run seed before rendering the app. */
export function DatabaseGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    migrate(db, migrations)
      .then(() => {
        seedDefaults(db, Date.now());
        if (!cancelled) setState({ status: 'ready' });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'error') {
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="smallBold">Database setup failed</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {state.message}
        </ThemedText>
      </ThemedView>
    );
  }

  if (state.status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
});
