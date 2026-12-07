import { EmptyState, Screen } from '@/components/screen';

// Phase 4: monthly income vs expenses, spending by category, trends, CSV export.
export default function ReportsScreen() {
  return (
    <Screen title="Reports">
      <EmptyState title="Nothing to report yet" hint="Reports appear once a few transactions are recorded." />
    </Screen>
  );
}
