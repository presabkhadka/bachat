import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MoneyColors, Spacing } from '@/constants/theme';
import { addCategory, deleteCategory, listCategories, renameCategory } from '@/data/actions';
import { db } from '@/db/client';
import { useTheme } from '@/hooks/use-theme';

export default function CategoriesScreen() {
  const theme = useTheme();
  const { data: cats } = useLiveQuery(listCategories(db));
  const [newName, setNewName] = useState('');
  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.backgroundSelected }];

  const add = () => {
    if (!newName.trim()) return;
    addCategory(db, newName, Date.now());
    setNewName('');
  };

  const confirmDelete = (id: string, name: string) =>
    Alert.alert(`Delete “${name}”?`, 'Its transactions become uncategorized.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteCategory(db, id) },
    ]);

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen options={{ title: 'Categories' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.row}>
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder="New category"
            placeholderTextColor={theme.textSecondary}
            onSubmitEditing={add}
            style={[inputStyle, styles.flex]}
          />
          <Pressable onPress={add} hitSlop={8}>
            <ThemedText type="linkPrimary">Add</ThemedText>
          </Pressable>
        </View>

        {cats.map((c) => (
          <CategoryRow key={c.id} name={c.name} onRename={(n) => renameCategory(db, c.id, n)} onDelete={() => confirmDelete(c.id, c.name)} />
        ))}
      </ScrollView>
    </ThemedView>
  );
}

function CategoryRow({ name, onRename, onDelete }: { name: string; onRename: (n: string) => void; onDelete: () => void }) {
  const theme = useTheme();
  const [draft, setDraft] = useState(name);
  const commit = () => {
    const clean = draft.trim();
    if (!clean) return setDraft(name);
    if (clean !== name) {
      try {
        onRename(clean);
      } catch {
        Alert.alert('That name is already used');
        setDraft(name);
      }
    }
  };
  return (
    <View style={styles.row}>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onEndEditing={commit}
        style={[styles.input, styles.flex, { color: theme.text, borderColor: theme.backgroundSelected }]}
      />
      <Pressable onPress={onDelete} hitSlop={8}>
        <ThemedText type="small" style={{ color: MoneyColors.expense }}>
          Delete
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: Spacing.two, paddingVertical: Spacing.two, fontSize: 16 },
});
