import * as LocalAuthentication from 'expo-local-authentication';
import Storage from 'expo-sqlite/kv-store';
import { type ReactNode, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const KEY = 'appLockEnabled';
/** Coming back within this window (e.g. from a permission dialog) does not re-lock. */
const GRACE_MS = 60_000;

// ------------------------------------------------------------ setting store

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const readEnabled = () => Storage.getItemSync(KEY) === '1';

export function useAppLockEnabled(): boolean {
  return useSyncExternalStore(subscribe, readEnabled);
}

/** Device has a fingerprint/face or at least a PIN/pattern/password set up. */
export async function canUseAppLock(): Promise<boolean> {
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

export function authenticate(promptMessage = 'Unlock Expenses'): Promise<boolean> {
  return LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Cancel',
    disableDeviceFallback: false, // allow PIN/pattern if fingerprint fails
  }).then((r) => r.success);
}

/** Turning the lock on or off requires a successful unlock first. */
export async function setAppLockEnabled(enabled: boolean): Promise<boolean> {
  if (!(await authenticate(enabled ? 'Confirm to turn on app lock' : 'Confirm to turn off app lock'))) return false;
  Storage.setItemSync(KEY, enabled ? '1' : '0');
  listeners.forEach((l) => l());
  return true;
}

// ------------------------------------------------------------ gate

/**
 * Covers the app with a lock screen on launch and after it has been in the
 * background for longer than GRACE_MS. Children stay mounted underneath so
 * SMS syncing and navigation state continue.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const enabled = useAppLockEnabled();
  const [locked, setLocked] = useState(enabled);
  const backgroundedAt = useRef<number | null>(null);
  const prompting = useRef(false);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      if (await authenticate()) setLocked(false);
    } finally {
      prompting.current = false;
    }
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        backgroundedAt.current = Date.now();
      } else if (state === 'active' && backgroundedAt.current !== null) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (readEnabled() && away > GRACE_MS && !prompting.current) setLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  // Prompt automatically whenever the lock screen appears.
  useEffect(() => {
    if (locked && enabled) void unlock();
  }, [locked, enabled, unlock]);

  return (
    <View style={styles.flex}>
      {children}
      {locked && enabled ? <LockScreen onUnlock={unlock} /> : null}
    </View>
  );
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const theme = useTheme();
  return (
    <ThemedView style={[StyleSheet.absoluteFill, styles.lock]}>
      <ThemedText type="subtitle">Expenses is locked</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Use your fingerprint or screen lock to continue.
      </ThemedText>
      <Pressable onPress={onUnlock} style={[styles.button, { backgroundColor: theme.text }]}>
        <ThemedText type="smallBold" style={{ color: theme.background }}>
          Unlock
        </ThemedText>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  lock: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  button: { borderRadius: 12, paddingVertical: Spacing.three, paddingHorizontal: Spacing.five },
});
