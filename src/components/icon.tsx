import { SymbolView, type SymbolViewProps } from 'expo-symbols';

/** Material Symbols on Android, SF Symbols on iOS. */
export function Icon({ name, size = 20, color }: { name: SymbolViewProps['name']; size?: number; color: string }) {
  return <SymbolView name={name} size={size} tintColor={color} />;
}
