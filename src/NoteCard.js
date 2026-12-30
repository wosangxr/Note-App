import { Pressable, StyleSheet, View } from 'react-native';
import { clock, paper, parseStamp, shortDate } from './days.js';
import { categoryName, GENERAL, summary } from './notes.js';
import { Icon, T, useTheme } from './ui';

const SHOWN = 4;

export default function NoteCard({ note, when, dated, onPress, onLongPress }) {
  const theme = useTheme(), { title, text, items } = summary(note), date = parseStamp(when);
  const left = items.filter((i) => !i.done).length;
  const foot = [
    note.category !== GENERAL && categoryName(note.category),
    items.length > 0 && (left ? `เหลือ ${left} จาก ${items.length}` : 'ครบแล้ว'),
    date && (dated ? shortDate(date) : clock(date)),
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={onLongPress ? 'กดค้างเพื่อปักหมุดหรือทิ้ง' : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.card, { backgroundColor: paper(note.color, theme.dark), opacity: pressed ? 0.8 : 1 }]}
    >
      <T size="title" numberOfLines={2}>{title}</T>
      {items.length > 0 ? items.slice(0, SHOWN).map((item, i) => (
        <View key={i} style={styles.item}>
          <Icon name={item.done ? 'checkbox' : 'square-outline'} size={18} color={theme.ink} style={styles.box} />
          <T numberOfLines={1} style={[styles.flex, item.done && styles.done]}>{item.text}</T>
        </View>
      )) : !!text && <T numberOfLines={3}>{text}</T>}
      <View style={styles.foot}>{foot.map((part, i) => <T size="small" key={i}>{part}</T>)}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  item: { flexDirection: 'row', gap: 8 },
  box: { marginTop: 4 },
  flex: { flex: 1 },
  done: { textDecorationLine: 'line-through' },
  foot: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, marginTop: 4 },
});
