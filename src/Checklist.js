import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { readItems, writeItems } from './notes.js';
import { fonts, Icon, IconButton, T, useTheme } from './ui';

/** แก้รายการทีละบรรทัด: Enter เพิ่มข้อใหม่ ลบในข้อว่างกลับไปข้อก่อน วางหลายบรรทัดแยกเป็นหลายข้อ */
export default function Checklist({ content, onChange }) {
  const theme = useTheme(), inputs = useRef(new Map()), serial = useRef(0), focus = useRef(null);
  const withKeys = (items) => items.map((i) => ({ ...i, key: i.key ?? ++serial.current }));
  const [items, setItems] = useState(() => readItems(content).map((i, n) => ({ ...i, key: `first${n}` })));

  const update = (next, focusIndex) => {
    const list = withKeys(next.length ? next : [{ done: false, text: '' }]);
    if (focusIndex !== undefined) {
      const key = list[Math.max(0, Math.min(focusIndex, list.length - 1))].key;
      if (inputs.current.has(key)) inputs.current.get(key).focus();
      else focus.current = key;
    }
    setItems(list);
    onChange(writeItems(list));
  };
  const edit = (index, change) => update(items.map((item, i) => (i === index ? { ...item, ...change } : item)));
  const insert = (index, lines, first = items[index].text) => update([
    ...items.slice(0, index), { ...items[index], text: first }, ...lines.map((text) => ({ done: false, text })), ...items.slice(index + 1),
  ], index + lines.length);
  const remove = (index) => update(items.filter((_, i) => i !== index), index - 1);

  return (
    <View style={styles.list}>
      {items.map((item, i) => (
        <View key={item.key} style={styles.item}>
          <Pressable
            accessibilityRole="checkbox"
            aria-checked={item.done}
            accessibilityLabel={item.text || `ข้อ ${i + 1}`}
            onPress={() => edit(i, { done: !item.done })}
            style={styles.box}
          >
            <Icon name={item.done ? 'checkbox' : 'square-outline'} size={24} color={theme.ink} />
          </Pressable>
          <TextInput
            ref={(node) => {
              if (!node) { inputs.current.delete(item.key); return; }
              inputs.current.set(item.key, node);
              if (focus.current === item.key) { focus.current = null; node.focus(); }
            }}
            value={item.text}
            onChangeText={(text) => {
              const [first, ...rest] = text.split(/\r?\n/);
              if (rest.length) insert(i, rest, first);
              else edit(i, { text });
            }}
            onKeyPress={(e) => {
              if (e.nativeEvent.key === 'Backspace' && item.text === '' && items.length > 1) {
                e.preventDefault?.();
                remove(i);
              }
            }}
            onSubmitEditing={() => insert(i, [''])}
            submitBehavior="submit"
            returnKeyType="next"
            accessibilityLabel={`ข้อ ${i + 1}`}
            placeholder="เพิ่มรายการ"
            placeholderTextColor={theme.dark ? '#FFFFFFB8' : '#1B1A2EB8'}
            style={[styles.input, { color: theme.ink }, item.done && styles.done]}
          />
          {items.length > 1 && <IconButton icon="close" label={`ลบ ${item.text || `ข้อ ${i + 1}`}`} onPress={() => remove(i)} />}
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={() => insert(items.length - 1, [''])} style={styles.add}>
        <Icon name="add" size={24} color={theme.ink} />
        <T size="bold">เพิ่มข้อ</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginLeft: -10 },
  item: { flexDirection: 'row', alignItems: 'center' },
  box: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 18, minHeight: 48, paddingVertical: 0 },
  done: { textDecorationLine: 'line-through' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingLeft: 10, alignSelf: 'flex-start', paddingRight: 16 },
});
