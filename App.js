import { Mitr_500Medium } from '@expo-google-fonts/mitr/500Medium';
import { Sarabun_400Regular } from '@expo-google-fonts/sarabun/400Regular';
import { Sarabun_600SemiBold } from '@expo-google-fonts/sarabun/600SemiBold';
import { useFonts } from 'expo-font';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { stamp } from './src/days.js';
import * as store from './src/db.js';
import EditorScreen from './src/EditorScreen';
import { pickFile, saveFile, shareNote } from './src/files';
import ListScreen from './src/ListScreen';
import { newNote, packBackup, readBackup, shareText } from './src/notes.js';
import TrashScreen from './src/TrashScreen';
import { T, useTheme } from './src/ui';

export default function App() {
  const theme = useTheme(), [failed, setFailed] = useState(null);
  // ถ้าโหลดฟอนต์ไม่ได้ให้ใช้ฟอนต์ของเครื่องแทน
  const [fontsReady, fontError] = useFonts({ Mitr_500Medium, Sarabun_400Regular, Sarabun_600SemiBold });
  useEffect(() => { SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {}); }, [theme.bg]);
  return (
    <SafeAreaProvider style={{ backgroundColor: theme.bg }}>
      <StatusBar style="auto" />
      {failed ? (
        <View style={styles.failed}>
          <T size="title">เปิดโน้ตไม่ได้</T>
          <T>ปิดแอปแล้วเปิดใหม่ ถ้ายังไม่ได้ให้เช็กพื้นที่ว่างในเครื่อง อย่าเพิ่งลบแอป เพราะโน้ตอยู่ในเครื่องนี้ที่เดียว</T>
          <T size="small" color={theme.soft}>{String(failed.message || failed)}</T>
        </View>
      ) : (fontsReady || fontError) && (
        <SQLiteProvider databaseName="notes.db" onInit={store.migrate} onError={setFailed}>
          <Notes />
        </SQLiteProvider>
      )}
    </SafeAreaProvider>
  );
}

function Notes() {
  const db = useSQLiteContext(), theme = useTheme(), insets = useSafeAreaInsets();
  const [notes, setNotes] = useState(null), [sort, setSort] = useState('created');
  const [screen, setScreen] = useState({ name: 'list' }), [view, setView] = useState({ search: '', category: null });
  const [message, setMessage] = useState(null);

  const say = useCallback((text, undo) => setMessage({ text, undo }), []);
  const fail = useCallback((error) => { console.warn(error); say('ทำไม่สำเร็จ ลองอีกครั้ง'); }, [say]);
  const load = useCallback(() => store.getNotes(db).then(setNotes, fail), [db, fail]);

  useEffect(() => {
    load();
    store.getSetting(db, 'sort', 'created').then(setSort, () => {});
  }, [db, load]);
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), message.undo ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [message]);

  const run = async (work) => { try { await work(); await load(); } catch (e) { fail(e); } };
  const trash = (id) => run(async () => {
    await store.trashNote(db, id);
    say('ย้ายไปถังขยะแล้ว', () => run(() => store.restoreNote(db, id)));
  });
  const share = async (note) => {
    try { if (await shareNote(shareText(note)) === 'copied') say('คัดลอกข้อความแล้ว'); } catch (e) { if (e?.name !== 'AbortError') fail(e); }
  };

  const backup = async () => {
    if (!notes.length) { say('ยังไม่มีโน้ตให้สำรอง'); return; }
    try { await saveFile(`notes-${stamp().slice(0, 10)}.json`, packBackup(notes)); } catch (e) { fail(e); }
  };
  const restore = () => run(async () => {
    const text = await pickFile();
    if (text === null) return;
    const file = readBackup(text);
    if (!file) { say('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้'); return; }
    const added = await store.importNotes(db, file.notes);
    const extra = file.skipped ? ` อ่านไม่ได้ ${file.skipped} ใบ` : '';
    say((added ? `เพิ่มแล้ว ${added} ใบ` : 'มีโน้ตในไฟล์นี้ครบอยู่แล้ว') + extra);
  });

  const closeEditor = async (trashId) => {
    if (trashId) await trash(trashId);
    else await load();
    setScreen({ name: 'list' });
  };
  const open = (note) => { setMessage(null); setScreen({ name: 'editor', note }); };

  if (!notes) return null;
  return (
    <View style={styles.fill}>
      {screen.name === 'list' && (
        <ListScreen
          notes={notes}
          sort={sort}
          view={view}
          setView={setView}
          onOpen={open}
          onNew={(category) => open(newNote(new Date(), category || undefined))}
          onSort={(value) => { setSort(value); store.setSetting(db, 'sort', value).catch(fail); }}
          onPin={(note) => run(() => store.setPinned(db, note.id, !note.is_pinned))}
          onTrash={trash}
          onShare={share}
          onTrashScreen={() => { setMessage(null); setScreen({ name: 'trash' }); }}
          onExport={backup}
          onImport={restore}
        />
      )}
      {screen.name === 'editor' && (
        <EditorScreen db={db} note={screen.note} categories={[...new Set(notes.map((n) => n.category))]} onClose={closeEditor} onShare={share} />
      )}
      {screen.name === 'trash' && <TrashScreen db={db} onError={fail} onClose={() => { load(); setScreen({ name: 'list' }); }} />}
      {message && (
        <View style={[styles.snack, { backgroundColor: theme.ink, bottom: insets.bottom + 86 }]} accessibilityLiveRegion="polite" role="status">
          <T color={theme.bg} style={styles.snackText}>{message.text}</T>
          {message.undo && (
            <Pressable accessibilityRole="button" onPress={() => { message.undo(); setMessage(null); }} style={styles.undo}>
              <T size="bold" color={theme.bg} style={styles.underline}>เลิกทำ</T>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  failed: { flex: 1, justifyContent: 'center', padding: 28, gap: 10, maxWidth: 560, alignSelf: 'center' },
  snack: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingLeft: 18, paddingRight: 8, minHeight: 50, maxWidth: '92%' },
  snackText: { flexShrink: 1, paddingRight: 10 },
  undo: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  underline: { textDecorationLine: 'underline' },
});
