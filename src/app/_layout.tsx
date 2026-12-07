import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';

import { Colors, Fonts } from '@/constants/theme';
import { DatabaseGate } from '@/db/provider';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useSmsSync } from '@/ingestion/use-sms-sync';
import { AppLockGate } from '@/security/app-lock';
import { applySavedThemePreference } from '@/theme/preference';

// Before the first render, so a saved Light/Dark choice never flashes the system theme.
applySavedThemePreference();

function navigationTheme(dark: boolean) {
  const base = dark ? DarkTheme : DefaultTheme;
  const c = Colors[dark ? 'dark' : 'light'];
  const fonts = Object.fromEntries(
    Object.entries(base.fonts).map(([k, v]) => [k, { ...v, fontFamily: Fonts.sans ?? v.fontFamily }])
  ) as typeof base.fonts;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.accent,
      background: c.background,
      card: c.background,
      text: c.text,
      border: c.border,
      notification: c.accent,
    },
    fonts,
  };
}

export default function RootLayout() {
  const dark = useIsDark();
  const colors = useTheme();
  const theme = useMemo(() => navigationTheme(dark), [dark]);

  // Colour behind the app (keyboard gaps, screen transitions) follows the theme too.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <DatabaseGate>
        <AppLockGate>
          <App />
        </AppLockGate>
      </DatabaseGate>
    </ThemeProvider>
  );
}

/** Rendered only after migrations, so syncing can write to the database. */
function App() {
  const colors = useTheme();
  useSmsSync();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: Fonts.sans, fontWeight: '600' },
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
