import { count, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, PermissionsAndroid, Pressable, StyleSheet, TextInput } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { db } from '@/db/client';
import { rawMessages } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { syncSmsInbox } from '@/ingestion/use-sms-sync';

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
        'Expenses records your Nabil Bank deposit and withdrawal alerts automatically. ' +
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

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Bank sender ID</ThemedText>
        <TextInput
          value={senderDraft}
          onChangeText={setSenderDraft}
          autoCapitalize="characters"
          autoCorrect={false}
          style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
        />
        {senderDraft.trim() !== status?.senderId ? (
          <Pressable onPress={saveSender} hitSlop={8}>
            <ThemedText type="linkPrimary">Save sender</ThemedText>
          </Pressable>
        ) : null}
        <ThemedText type="small" themeColor="textSecondary">
          Must match the sender shown in Messages exactly (case doesn’t matter).
        </ThemedText>
      </ThemedView>

      <Card
        title="Processing"
        tone="neutral"
        action={{ label: 'Process inbox now', onPress: processNow }}>
        {`Waiting in native inbox: ${status?.pendingInbox ?? 0}\nNeeds review (unrecognised format): ${needsReview}`}
      </Card>
    </Screen>
  );
}

type Tone = 'good' | 'warn' | 'bad' | 'neutral';
const TONE_COLOR: Record<Tone, string | undefined> = {
  good: '#1f9d55',
  warn: '#c27c0e',
  bad: '#d64545',
  neutral: undefined,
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
  const color = TONE_COLOR[tone];
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="smallBold" style={color ? { color } : undefined}>
        {title}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {children}
      </ThemedText>
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={8}>
          <ThemedText type="linkPrimary">{action.label}</ThemedText>
        </Pressable>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: Spacing.two, paddingVertical: Spacing.two, fontSize: 16 },
});
