import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { addCategory, deleteCategory, listCategories, renameCategory } from '@/data/actions';
import { db } from '@/db/client';
import { useTheme } from '@/hooks/use-theme';

export default function CategoriesScreen() {
  const { data: cats } = useLiveQuery(listCategories(db));
  const [newName, setNewName] = useState('');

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
          <TextField
            value={newName}
            onChangeText={setNewName}
            placeholder="New category"
            accessibilityLabel="New category name"
            onSubmitEditing={add}
            style={styles.flex}
          />
          <Button label="Add" onPress={add} disabled={!newName.trim()} style={styles.add} />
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
      <TextField
        value={draft}
        onChangeText={setDraft}
        onEndEditing={commit}
        accessibilityLabel={`Rename ${name}`}
        style={styles.flex}
      />
      <Pressable onPress={onDelete} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Delete ${name}`}>
        <ThemedText type="linkPrimary" style={{ color: theme.danger }}>
          Delete
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  add: { paddingVertical: 12 },
});
