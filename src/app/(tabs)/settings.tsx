import { EmptyState, Screen } from '@/components/screen';

// Phase 3: SMS permission status, sender ID, battery/auto-launch shortcuts, delete data.
export default function SettingsScreen() {
  return (
    <Screen title="Settings">
      <EmptyState
        title="SMS capture not set up"
        hint="SMS access and background capture are added in the next phase."
      />
    </Screen>
  );
}
