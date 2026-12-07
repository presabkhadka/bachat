import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

const KEY = 'themePreference';
const listeners = new Set<() => void>();

function read(): ThemePreference {
  const value = Storage.getItemSync(KEY);
  return value === 'light' || value === 'dark' ? value : 'system';
}

/** Overrides the app's colour scheme; every `useColorScheme()` follows it. */
function apply(preference: ThemePreference) {
  Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
}

/** Call once at startup, before the first render, so the saved theme shows without a flash. */
export function applySavedThemePreference() {
  apply(read());
}

export function setThemePreference(preference: ThemePreference) {
  Storage.setItemSync(KEY, preference);
  apply(preference);
  listeners.forEach((l) => l());
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, read);
}
