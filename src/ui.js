import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const LIGHT = { dark: false, bg: '#FFFFFF', ink: '#1B1A2E', soft: '#5B5A70', field: '#EEEFF6', line: '#1B1A2E', danger: '#B3202C' };
const DARK = { dark: true, bg: '#1B1A2E', ink: '#FFFFFF', soft: '#BDBBD3', field: '#2D2B47', line: '#FFFFFF', danger: '#FF9A93' };

export const useTheme = () => (useColorScheme() === 'dark' ? DARK : LIGHT);

export const fonts = { head: 'Mitr_500Medium', body: 'Sarabun_400Regular', bold: 'Sarabun_600SemiBold' };

const SIZES = {
  date: { fontFamily: fonts.head, fontSize: 25, lineHeight: 38 },
  title: { fontFamily: fonts.head, fontSize: 17, lineHeight: 27 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 25 },
  bold: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 25 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22 },
};

export function T({ size = 'body', color, style, ...rest }) {
  const theme = useTheme();
  return <Text style={[SIZES[size], { color: color || theme.ink }, style]} {...rest} />;
}

/** ไอคอนเป็นอักขระในฟอนต์ จึงซ่อนจากโปรแกรมอ่านหน้าจอ */
export const Icon = (props) => <Ionicons aria-hidden {...props} />;

export function IconButton({ icon, label, onPress, color, on, disabled }) {
  const theme = useTheme();
  const ink = color || theme.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={!!on}
      aria-disabled={!!disabled}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.icon, (pressed || on) && { backgroundColor: theme.dark ? '#FFFFFF2E' : '#1B1A2E22' }]}
    >
      <Icon name={icon} size={24} color={ink} />
    </Pressable>
  );
}

export function Button({ label, icon, onPress, background, color, style }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: background || theme.field, opacity: pressed ? 0.75 : 1 }, style]}>
      {icon && <Icon name={icon} size={20} color={color || theme.ink} />}
      <T size="bold" color={color}>{label}</T>
    </Pressable>
  );
}

/** แผงจากขอบล่าง ใช้ทั้งเมนู ตัวเลือก และคำถามยืนยัน */
export function Sheet({ title, text, onClose, children }) {
  const theme = useTheme(), insets = useSafeAreaInsets();
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.back}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="ปิด" accessibilityRole="button" onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.bg, paddingBottom: insets.bottom + 20 }]}>
          <T size="title" accessibilityRole="header">{title}</T>
          {text && <T color={theme.soft}>{text}</T>}
          <ScrollView style={styles.grow} contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function Row({ icon, label, note, onPress, on, danger, swatch }) {
  const theme = useTheme(), ink = danger ? theme.danger : theme.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={note ? `${label} ${note}` : label}
      aria-selected={!!on}
      onPress={onPress}
      style={({ pressed }) => [styles.row, (pressed || on) && { backgroundColor: theme.field }]}
    >
      {swatch && <View style={[styles.swatch, { backgroundColor: swatch }]} />}
      {icon && <Icon name={icon} size={22} color={ink} />}
      <View style={styles.rowText}>
        <T color={ink}>{label}</T>
        {note && <T size="small" color={theme.soft}>{note}</T>}
      </View>
      {on && <Icon name="checkmark" size={22} color={ink} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  back: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: '#0D0C1A99' },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '85%', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 22, paddingHorizontal: 20 },
  grow: { flexGrow: 0 },
  sheetBody: { paddingTop: 10, gap: 2 },
  row: { minHeight: 52, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowText: { flex: 1 },
  swatch: { width: 28, height: 28, borderRadius: 8 },
});
