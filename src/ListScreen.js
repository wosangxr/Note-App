import { useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dayColor, dayLabel, longDate, paper } from './days.js';
import NoteCard from './NoteCard';
import { categoryName, filterNotes, groupByDay } from './notes.js';
import { Button, fonts, Icon, IconButton, Row, Sheet, T, useTheme } from './ui';

/** กระดาษปฏิทินฉีกหน้าโน้ตของแต่ละวัน */
function DayTile({ group }) {
  const theme = useTheme();
  if (!group.date) {
    return (
      <View style={[styles.tile, { backgroundColor: theme.field }]} accessible accessibilityRole="header" accessibilityLabel={group.key === 'pinned' ? 'ปักหมุด' : 'ไม่รู้วันที่'}>
        <Icon name={group.key === 'pinned' ? 'pin' : 'help'} size={26} color={theme.ink} />
      </View>
    );
  }
  const label = dayLabel(group.date);
  return (
    <View style={[styles.tile, { backgroundColor: paper(dayColor(group.date), theme.dark) }]} accessible accessibilityRole="header" accessibilityLabel={label.full}>
      <T size="small">{label.day}</T>
      <T style={styles.number}>{label.number}</T>
      <T size="small">{label.month}</T>
    </View>
  );
}

export default function ListScreen({ notes, sort, view, setView, onOpen, onNew, onSort, onTrash, onPin, onShare, onTrashScreen, onExport, onImport }) {
  const theme = useTheme(), insets = useSafeAreaInsets(), { width } = useWindowDimensions();
  const [menu, setMenu] = useState(false), [picked, setPicked] = useState(null);
  const { search, category } = view, today = new Date();
  const used = [...new Set(notes.map((n) => n.category))].sort((a, b) => categoryName(a).localeCompare(categoryName(b), 'th'));
  // หมวดที่เลือกอยู่อาจหายไปหลังลบโน้ตใบสุดท้ายของหมวดนั้น
  const active = used.includes(category) ? category : null;
  const found = filterNotes(notes, { search, category: active }), groups = groupByDay(found, sort);
  const columns = width >= 720 ? 2 : 1;
  const act = (work) => () => {
    setMenu(false);
    setPicked(null);
    // iOS เปิดหน้าต่างแชร์หรือเลือกไฟล์ไม่ได้ถ้าแผงนี้ยังปิดไม่เสร็จ
    if (Platform.OS === 'ios') setTimeout(work, 400);
    else work();
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <FlatList
        data={groups}
        keyExtractor={(g) => g.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.list, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 100, paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }]}
        ListHeaderComponent={(
          <View style={styles.header}>
            <View style={styles.top}>
              <T size="date" accessibilityRole="header" style={styles.flex}>{longDate(today)}</T>
              <IconButton icon="ellipsis-horizontal" label="เมนู" onPress={() => setMenu(true)} />
            </View>
            {notes.length > 0 && (
              <View style={[styles.search, { backgroundColor: theme.field }]}>
                <Icon name="search" size={20} color={theme.soft} />
                <TextInput
                  value={search}
                  onChangeText={(text) => setView({ ...view, search: text })}
                  placeholder="ค้นหาโน้ต"
                  placeholderTextColor={theme.soft}
                  accessibilityLabel="ค้นหาโน้ต"
                  autoCorrect={false}
                  returnKeyType="search"
                  style={[styles.input, { color: theme.ink }]}
                />
                {search !== '' && <IconButton icon="close" label="ล้างคำค้น" onPress={() => setView({ ...view, search: '' })} />}
              </View>
            )}
            {used.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
                {[null, ...used].map((c) => (
                  <Pressable
                    key={c ?? ''}
                    accessibilityRole="button"
                    aria-selected={active === c}
                    onPress={() => setView({ ...view, category: c })}
                    style={[styles.chip, { backgroundColor: active === c ? theme.ink : theme.field }]}
                  >
                    <T size="bold" color={active === c ? theme.bg : theme.ink}>{c === null ? 'ทั้งหมด' : categoryName(c)}</T>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        )}
        ListEmptyComponent={notes.length === 0 ? (
          <View style={styles.empty}>
            <T size="title">ยังไม่มีโน้ต</T>
            <T color={theme.soft}>โน้ตที่เขียนวันนี้จะเป็นสีของวันนี้</T>
          </View>
        ) : (
          <View style={styles.empty}>
            <T size="title">ไม่พบโน้ตที่ตรงกัน</T>
            <Button label="ดูโน้ตทั้งหมด" onPress={() => setView({ search: '', category: null })} />
          </View>
        )}
        renderItem={({ item: group }) => (
          <View style={styles.group}>
            <DayTile group={group} />
            <View style={styles.columns}>
              {Array.from({ length: columns }, (_, c) => (
                <View key={c} style={styles.column}>
                  {group.notes.filter((_n, i) => i % columns === c).map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      when={sort === 'updated' ? note.updated_at : note.created_at}
                      dated={!group.date}
                      onPress={() => onOpen(note)}
                      onLongPress={() => setPicked(note)}
                    />
                  ))}
                </View>
              ))}
            </View>
          </View>
        )}
      />
      <Button
        icon="add"
        label="เขียนโน้ต"
        onPress={() => onNew(active)}
        background={theme.ink}
        color={theme.bg}
        style={[styles.write, { bottom: insets.bottom + 20 }]}
      />

      {menu && (
        <Sheet title="เมนู" onClose={() => setMenu(false)}>
          <Row icon="calendar-outline" label="เรียงตามวันที่เขียน" on={sort === 'created'} onPress={act(() => onSort('created'))} />
          <Row icon="time-outline" label="เรียงตามที่แก้ล่าสุด" on={sort === 'updated'} onPress={act(() => onSort('updated'))} />
          <Row icon="download-outline" label="สำรองโน้ตเป็นไฟล์" note="โน้ตอยู่ในเครื่องนี้ที่เดียว ลบแอปแล้วหายหมด" onPress={act(onExport)} />
          <Row icon="push-outline" label="กู้คืนจากไฟล์" note="เพิ่มเฉพาะใบที่ยังไม่มี" onPress={act(onImport)} />
          <Row icon="trash-outline" label="ถังขยะ" onPress={act(onTrashScreen)} />
        </Sheet>
      )}
      {picked && (
        <Sheet title={picked.title || 'โน้ต'} onClose={() => setPicked(null)}>
          <Row icon={picked.is_pinned ? 'pin' : 'pin-outline'} label={picked.is_pinned ? 'เลิกปักหมุด' : 'ปักหมุด'} onPress={act(() => onPin(picked))} />
          <Row icon="share-outline" label="แชร์" onPress={act(() => onShare(picked))} />
          <Row icon="trash-outline" label="ทิ้ง" danger onPress={act(() => onTrash(picked.id))} />
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  list: { width: '100%', maxWidth: 960, alignSelf: 'center', flexGrow: 1 },
  header: { gap: 12, marginBottom: 18 },
  top: { flexDirection: 'row', alignItems: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingLeft: 14, paddingRight: 4, minHeight: 50, maxWidth: 560 },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 16, minHeight: 48, paddingVertical: 0 },
  chips: { gap: 8 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center' },
  group: { flexDirection: 'row', gap: 6, marginBottom: 18 },
  tile: { width: 62, borderRadius: 14, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', minHeight: 62 },
  number: { fontFamily: fonts.head, fontSize: 30, lineHeight: 40 },
  columns: { flex: 1, flexDirection: 'row', gap: 6 },
  column: { flex: 1, gap: 6 },
  empty: { flex: 1, alignItems: 'flex-start', gap: 10, paddingTop: 20 },
  write: { position: 'absolute', alignSelf: 'center', minHeight: 54, borderRadius: 27, paddingHorizontal: 26 },
});
