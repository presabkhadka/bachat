import { EmptyState, Screen } from '@/components/screen';

// Phase 4: FlashList of transactions with search, date and category filters.
export default function TransactionsScreen() {
  return (
    <Screen title="Transactions">
      <EmptyState
        title="No transactions yet"
        hint="Deposits and withdrawals from your Nabil Bank SMS alerts will be listed here."
      />
    </Screen>
  );
}
