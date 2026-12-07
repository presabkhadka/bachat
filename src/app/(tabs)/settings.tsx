import { count, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, PermissionsAndroid, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { type Palette, Radius, Spacing } from '@/constants/theme';
import { deleteAllData } from '@/data/actions';
import { exportTransactionsCsv, pickAndImportCsv } from '@/data/export';
import { db } from '@/db/client';
import { rawMessages } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { syncSmsInbox } from '@/ingestion/use-sms-sync';
import { canUseAppLock, setAppLockEnabled, useAppLockEnabled } from '@/security/app-lock';
import { setThemePreference, type ThemePreference, useThemePreference } from '@/theme/preference';
import { refreshWidget } from '@/widget/refresh';

import SmsInbox from '../../../modules/sms-inbox';

const RECEIVE_SMS = PermissionsAndroid.PERMISSIONS.RECEIVE_SMS;

interface Status {
  smsGranted: boolean;
  batteryUnrestricted: boolean;
  pendingInbox: number;
  senderId: string;
}

function readStatus(smsGranted: boolean): Status {
  return {
    smsGranted,
    batteryUnrestricted: SmsInbox?.isIgnoringBatteryOptimizations() ?? false,
    pendingInbox: SmsInbox?.pendingCount() ?? 0,
    senderId: SmsInbox?.getSenderId() ?? '',
  };
}

export default function SettingsScreen() {
  const theme = useTheme();
  const themePreference = useThemePreference();
  const [status, setStatus] = useState<Status | null>(null);
  const [senderDraft, setSenderDraft] = useState('');

  const { data: reviewRows } = useLiveQuery(
    db.select({ n: count() }).from(rawMessages).where(eq(rawMessages.status, 'needs-review'))
  );
  const needsReview = reviewRows[0]?.n ?? 0;

  const refresh = useCallback(async () => {
    const granted = await PermissionsAndroid.check(RECEIVE_SMS);
    const next = readStatus(granted);
    setStatus(next);
    setSenderDraft((d) => d || next.senderId);
  }, []);

  // Re-check whenever the screen is shown or the user returns from system settings.
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const requestSms = async () => {
    const result = await PermissionsAndroid.request(RECEIVE_SMS, {
      title: 'Allow reading bank SMS',
      message:
        'Bachat records your Nabil Bank deposit and withdrawal alerts automatically. ' +
        'Only messages from your bank sender are kept, and they never leave this phone.',
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    });
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
      Alert.alert(
        'Permission blocked',
        'Open App info → Permissions → SMS and allow it. If SMS is greyed out, tap ⋮ → "Allow restricted settings" first.',
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Open App info', onPress: () => Linking.openSettings() }]
      );
    }
    await refresh();
  };

  const saveSender = () => {
    const value = senderDraft.trim();
    if (!SmsInbox || !value) return;
    SmsInbox.setSenderId(value);
    void refresh();
  };

  const processNow = () => {
    syncSmsInbox();
    void refresh();
  };

  const appLock = useAppLockEnabled();
  const toggleAppLock = async () => {
    if (!appLock && !(await canUseAppLock())) {
      Alert.alert('No screen lock set up', 'Add a fingerprint or a PIN in Android settings first.');
      return;
    }
    await setAppLockEnabled(!appLock);
  };

  const exportCsv = () =>
    Alert.alert(
      'Export transactions?',
      'The CSV contains your amounts, dates and descriptions. Only share it somewhere you trust.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Export',
          onPress: () => {
            exportTransactionsCsv().catch(() => Alert.alert('Export failed'));
          },
        },
      ]
    );

  const importCsv = async () => {
    try {
      const report = await pickAndImportCsv();
      if (!report) return;
      refreshWidget();
      const lines = [
        `Imported: ${report.imported}`,
        `Already present (skipped): ${report.duplicates}`,
        report.categoriesCreated.length ? `New categories: ${report.categoriesCreated.join(', ')}` : null,
        report.errors.length
          ? `Problems:\n${report.errors.slice(0, 5).map((e) => `line ${e.line}: ${e.reason}`).join('\n')}`
          : null,
      ].filter(Boolean);
      Alert.alert(report.errors.length && !report.imported ? 'Nothing imported' : 'Import finished', lines.join('\n'));
    } catch {
      Alert.alert('Import failed', 'The file could not be read.');
    }
  };

  const deleteEverything = () =>
    Alert.alert('Delete all data?', 'Removes every stored bank SMS and transaction from this phone. Categories are kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete all',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Are you sure?', 'This cannot be undone. Export a CSV first if you want a copy.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Yes, delete',
              style: 'destructive',
              onPress: () => {
                if (SmsInbox) SmsInbox.ack(SmsInbox.getPending().map((p) => p.nativeId));
                deleteAllData(db);
                refreshWidget();
                void refresh();
              },
            },
          ]),
      },
    ]);

  if (!SmsInbox) {
    return (
      <Screen title="Settings">
        <Card title="Native module missing" tone="bad">
          This build does not include SMS capture. Install a development or release build (not Expo Go).
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="Settings">
      <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <ThemedText type="smallBold">Appearance</ThemedText>
        <Segmented<ThemePreference>
          label="Theme"
          value={themePreference}
          onChange={setThemePreference}
          options={[
            { value: 'system', label: 'System', icon: { ios: 'circle.lefthalf.filled', android: 'contrast' } },
            { value: 'light', label: 'Light', icon: { ios: 'sun.max', android: 'light_mode' } },
            { value: 'dark', label: 'Dark', icon: { ios: 'moon', android: 'dark_mode' } },
          ]}
        />
        <ThemedText type="small" themeColor="textSecondary">
          System follows your phone’s dark mode setting.
        </ThemedText>
      </View>

      <Card
        title={status?.smsGranted ? 'SMS access: on' : 'SMS access: off'}
        tone={status?.smsGranted ? 'good' : 'bad'}
        action={status?.smsGranted ? undefined : { label: 'Allow SMS access', onPress: requestSms }}>
        Needed to catch bank alerts as they arrive. Only messages from the sender below are stored; everything
        else is ignored. If the option is greyed out (sideloaded app), open App info → ⋮ → “Allow restricted
        settings”, then try again.
      </Card>

      <Card
        title={status?.batteryUnrestricted ? 'Battery: unrestricted' : 'Battery: optimized'}
        tone={status?.batteryUnrestricted ? 'good' : 'warn'}
        action={
          status?.batteryUnrestricted
            ? undefined
            : { label: 'Stop optimizing', onPress: () => SmsInbox?.requestIgnoreBatteryOptimizations() }
        }>
        OnePlus can stop apps in the background. Allow unrestricted battery use so SMS are captured even when the
        app is closed.
      </Card>

      <Card
        title="Auto-launch and background activity"
        tone="neutral"
        action={{ label: 'Open App info', onPress: () => Linking.openSettings() }}>
        In App info → Battery usage, turn on “Allow background activity” and “Allow auto-launch”. Don’t force
        stop the app: Android blocks SMS delivery to force-stopped apps until you open it again.
      </Card>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <ThemedText type="smallBold">Bank sender ID</ThemedText>
        <TextField
          value={senderDraft}
          onChangeText={setSenderDraft}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Bank sender ID"
          style={{ backgroundColor: theme.background }}
        />
        <ThemedText type="small" themeColor="textSecondary">
          Must match the sender shown in Messages exactly (case doesn’t matter).
        </ThemedText>
        {senderDraft.trim() !== status?.senderId ? (
          <Button label="Save sender" size="sm" onPress={saveSender} />
        ) : null}
      </View>

      <Card
        title="Processing"
        tone="neutral"
        action={{ label: 'Process inbox now', onPress: processNow }}>
        {`Waiting in native inbox: ${status?.pendingInbox ?? 0}\nNeeds review (unrecognised format): ${needsReview}`}
      </Card>

      <Card
        title={`Needs review: ${needsReview}`}
        tone={needsReview > 0 ? 'warn' : 'neutral'}
        action={{ label: 'Open review list', onPress: () => router.push('/review') }}>
        Bank messages that did not match a known format. They are kept here instead of being guessed.
      </Card>

      <Card
        title={appLock ? 'App lock: on' : 'App lock: off'}
        tone={appLock ? 'good' : 'warn'}
        action={{ label: appLock ? 'Turn off' : 'Turn on', onPress: () => void toggleAppLock() }}>
        Ask for your fingerprint (or PIN) when opening the app or returning to it after a minute away. The
        home-screen widget still shows this month’s totals.
      </Card>

      <Card title="Categories" tone="neutral" action={{ label: 'Manage categories', onPress: () => router.push('/categories') }}>
        Add, rename or delete spending categories.
      </Card>

      <Card title="Export" tone="neutral" action={{ label: 'Export CSV', onPress: exportCsv }}>
        Save all transactions as a CSV for your own records. Original SMS text is not included.
      </Card>

      <Card title="Import" tone="neutral" action={{ label: 'Import CSV', onPress: () => void importCsv() }}>
        Restore transactions from a CSV made with Export CSV (for example after reinstalling). Rows you already
        have are skipped, so importing the same file twice is safe.
      </Card>

      <Card title="Delete data" tone="bad" action={{ label: 'Delete all data', onPress: deleteEverything }}>
        Remove every stored message and transaction from this phone.
      </Card>
    </Screen>
  );
}

type Tone = 'good' | 'warn' | 'bad' | 'neutral';
const TONE_COLOR: Record<Tone, keyof Palette> = {
  good: 'income',
  warn: 'warning',
  bad: 'danger',
  neutral: 'text',
};

function Card({
  title,
  tone,
  action,
  children,
}: {
  title: string;
  tone: Tone;
  action?: { label: string; onPress: () => void };
  children: string;
}) {
  const theme = useTheme();
  const color = theme[TONE_COLOR[tone]];
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View style={styles.titleRow}>
        {tone !== 'neutral' ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
        <ThemedText type="smallBold" style={{ color, flex: 1 }}>
          {title}
        </ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {children}
      </ThemedText>
      {action ? (
        <Button
          label={action.label}
          size="sm"
          variant={tone === 'bad' ? 'danger' : 'outline'}
          onPress={action.onPress}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.panel, borderWidth: StyleSheet.hairlineWidth, padding: 18, gap: Spacing.two },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dot: { width: 8, height: 8, borderRadius: 4 },
  action: { marginTop: Spacing.one },
});
