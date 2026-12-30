import { useCallback, useEffect, useState } from 'react';
import { BackHandler, FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as store from './db.js';
import NoteCard from './NoteCard';
import { summary } from './notes.js';
import { IconButton, Row, Sheet, T, useTheme } from './ui';

export default function TrashScreen({ db, onClose, onError }) {
  const theme = useTheme(), insets = useSafeAreaInsets();
  const [notes, setNotes] = useState(null), [picked, setPicked] = useState(null), [asking, setAsking] = useState(false);

  const load = useCallback(() => store.getTrash(db).then(setNotes, onError), [db, onError]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => back.remove();
  }, [onClose]);

  const run = (work) => async () => {
    setPicked(null);
    setAsking(false);
    try { await work(); await load(); } catch (e) { onError(e); }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <FlatList
        data={notes || []}
        keyExtractor={(n) => String(n.id)}
        contentContainerStyle={[styles.list, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 }]}
        ListHeaderComponent={(
          <View style={styles.header}>
            <View style={styles.top}>
              <IconButton icon="arrow-back" label="กลับ" onPress={onClose} />
              <T size="date" accessibilityRole="header" style={styles.flex}>ถังขยะ</T>
              {notes?.length > 0 && <IconButton icon="trash-outline" label="ล้างถังขยะ" onPress={() => setAsking(true)} />}
            </View>
            <T color={theme.soft}>{notes?.length === 0 ? 'ไม่มีโน้ตในถังขยะ' : `แตะเพื่อกู้คืน โน้ตที่ทิ้งเกิน ${store.TRASH_DAYS} วันจะถูกลบถาวร`}</T>
          </View>
        )}
        renderItem={({ item }) => <NoteCard note={item} when={item.deleted_at} dated onPress={() => setPicked(item)} />}
      />
      {picked && (
        <Sheet title={summary(picked).title} onClose={() => setPicked(null)}>
          <Row icon="arrow-undo-outline" label="กู้คืน" onPress={run(() => store.restoreNote(db, picked.id))} />
          <Row icon="trash-outline" label="ลบถาวร" danger onPress={run(() => store.deleteNote(db, picked.id))} />
        </Sheet>
      )}
      {asking && (
        <Sheet title={`ลบถาวร ${notes.length} ใบ?`} text="กู้คืนไม่ได้อีก" onClose={() => setAsking(false)}>
          <Row icon="trash-outline" label="ลบถาวร" danger onPress={run(() => store.emptyTrash(db))} />
          <Row icon="close" label="ไม่ลบ" onPress={() => setAsking(false)} />
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  list: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 16, gap: 8 },
  header: { gap: 6, marginBottom: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: -10 },
});
