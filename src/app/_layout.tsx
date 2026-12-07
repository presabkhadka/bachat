import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { DatabaseGate } from '@/db/provider';
import { useSmsSync } from '@/ingestion/use-sms-sync';
import { AppLockGate } from '@/security/app-lock';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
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
  useSmsSync();
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
