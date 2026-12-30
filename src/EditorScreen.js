import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Checklist from './Checklist';
import { COLORS, colorKey, paper, parseStamp, shortDate } from './days.js';
import { BASE_CATEGORIES, categoryFrom, categoryName, isEmpty } from './notes.js';
import { createSaver } from './saver.js';
import { Button, fonts, IconButton, Row, Sheet, T, useTheme } from './ui';

export default function EditorScreen({ db, note, categories, onClose, onShare }) {
  const theme = useTheme(), insets = useSafeAreaInsets();
  const [draft, setDraft] = useState({ ...note, color: colorKey(note.color) }), [sheet, setSheet] = useState(null), [typed, setTyped] = useState(''), [status, setStatus] = useState('');
  const [saver] = useState(() => createSaver(db, note, { onStatus: setStatus })), closing = useRef(false), body = useRef(null);

  const change = (part) => {
    const next = { ...draft, ...part };
    setDraft(next);
    setStatus('');
    saver.change(next);
  };

  // ถ้าบันทึกไม่สำเร็จให้อยู่หน้านี้ต่อ ข้อความจะได้ไม่หาย
  const close = useCallback(async (trash = false) => {
    if (closing.current) return;
    closing.current = true;
    const { ok, id } = await saver.close();
    if (ok) onClose(trash ? id : null);
    else closing.current = false;
  }, [saver, onClose]);

  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => { if (state !== 'active') saver.flush(); });
    const back = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => { app.remove(); back.remove(); };
  }, [saver, close]);

  const hint = theme.dark ? '#FFFFFFB8' : '#1B1A2EB8', edited = parseStamp(note.updated_at);
  const choose = (part) => { change(part); setSheet(null); setTyped(''); };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { backgroundColor: paper(draft.color, theme.dark) }]}>
      <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
        <IconButton icon="arrow-back" label="กลับ" onPress={() => close()} />
        <View style={styles.status} accessibilityLiveRegion="polite">
          <T size="small" numberOfLines={2}>
            {status === 'error' ? 'บันทึกไม่ได้ ข้อความยังอยู่ในหน้านี้ ลองกดกลับอีกครั้ง' : status === 'saved' ? 'บันทึกแล้ว' : edited && !status ? `แก้ล่าสุด ${shortDate(edited)}` : ''}
          </T>
        </View>
        <IconButton icon={draft.is_pinned ? 'pin' : 'pin-outline'} label={draft.is_pinned ? 'เลิกปักหมุด' : 'ปักหมุด'} on={draft.is_pinned} onPress={() => change({ is_pinned: draft.is_pinned ? 0 : 1 })} />
      </View>

      <ScrollView style={styles.grow} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <TextInput
          value={draft.title}
          onChangeText={(title) => change({ title: title.replace(/\n/g, ' ') })}
          onSubmitEditing={() => body.current?.focus()}
          submitBehavior="submit"
          multiline
          rows={1}
          scrollEnabled={false}
          maxLength={200}
          placeholder="ชื่อโน้ต"
          placeholderTextColor={hint}
          accessibilityLabel="ชื่อโน้ต"
          style={[styles.title, { color: theme.ink }]}
        />
        {draft.is_list ? (
          <Checklist content={draft.content} onChange={(content) => change({ content })} />
        ) : (
          <TextInput
            ref={body}
            value={draft.content}
            onChangeText={(content) => change({ content })}
            multiline
            scrollEnabled={false}
            autoFocus={!note.id}
            textAlignVertical="top"
            placeholder="เขียนอะไรก็ได้"
            placeholderTextColor={hint}
            accessibilityLabel="เนื้อหา"
            style={[styles.body, { color: theme.ink }]}
          />
        )}
      </ScrollView>

      <View style={[styles.bar, styles.tools, { paddingBottom: insets.bottom + 6 }]}>
        <IconButton icon="checkbox-outline" label={draft.is_list ? 'เปลี่ยนเป็นข้อความ' : 'เปลี่ยนเป็นรายการติ๊ก'} on={draft.is_list} onPress={() => change({ is_list: draft.is_list ? 0 : 1 })} />
        <IconButton icon="color-palette-outline" label="เปลี่ยนสี" onPress={() => setSheet('color')} />
        <Button label={categoryName(draft.category)} icon="folder-outline" background="transparent" onPress={() => setSheet('category')} style={styles.category} />
        <IconButton icon="share-outline" label="แชร์" disabled={isEmpty(draft)} onPress={() => onShare(draft)} />
        <IconButton icon="trash-outline" label="ทิ้ง" onPress={() => close(true)} />
      </View>

      {sheet === 'color' && (
        <Sheet title="สีของโน้ต" onClose={() => setSheet(null)}>
          {COLORS.map((c) => <Row key={c.key} swatch={theme.dark ? c.dark : c.light} label={c.name} on={draft.color === c.key} onPress={() => choose({ color: c.key })} />)}
        </Sheet>
      )}
      {sheet === 'category' && (
        <Sheet title="หมวด" onClose={() => { setSheet(null); setTyped(''); }}>
          <View style={styles.newCategory}>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              onSubmitEditing={() => typed.trim() && choose({ category: categoryFrom(typed) })}
              maxLength={30}
              placeholder="ตั้งหมวดใหม่"
              placeholderTextColor={theme.soft}
              accessibilityLabel="ตั้งหมวดใหม่"
              style={[styles.categoryInput, { color: theme.ink, backgroundColor: theme.field }]}
            />
            <Button label="ใช้หมวดนี้" background={theme.ink} color={theme.bg} onPress={() => typed.trim() && choose({ category: categoryFrom(typed) })} />
          </View>
          {[...new Set([...BASE_CATEGORIES, ...categories, draft.category])].map((c) => (
            <Row key={c} label={categoryName(c)} on={draft.category === c} onPress={() => choose({ category: c })} />
          ))}
        </Sheet>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  grow: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 6, width: '100%', maxWidth: 760, alignSelf: 'center' },
  tools: { paddingTop: 6, justifyContent: 'space-between' },
  status: { flex: 1, paddingHorizontal: 8 },
  category: { paddingHorizontal: 10, flexShrink: 1 },
  page: { flexGrow: 1, width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 8, paddingBottom: 40 },
  title: { fontFamily: fonts.head, fontSize: 26, lineHeight: 40, paddingVertical: 4 },
  body: { flexGrow: 1, fontFamily: fonts.body, fontSize: 18, lineHeight: 30, minHeight: 240, paddingVertical: 6 },
  newCategory: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  categoryInput: { flex: 1, minWidth: 0, borderRadius: 24, paddingHorizontal: 18, minHeight: 48, fontFamily: fonts.body, fontSize: 16 },
});
