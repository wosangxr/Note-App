// กติกาของโน้ตที่ไม่ขึ้นกับหน้าจอหรือฐานข้อมูล
import { colorKey, dayColor, parseStamp, stamp } from './days.js';

export const GENERAL = 'General';

// เวอร์ชัน 1 เก็บชื่อหมวดเป็นภาษาอังกฤษ จึงคงค่าในฐานข้อมูลไว้แล้วแปลตอนแสดง
const CATEGORY_NAMES = { General: 'ทั่วไป', Work: 'งาน', Personal: 'ส่วนตัว', Ideas: 'ไอเดีย', Study: 'เรียน', Shopping: 'ซื้อของ' };

export const BASE_CATEGORIES = Object.keys(CATEGORY_NAMES);
export const categoryName = (value) => (Object.hasOwn(CATEGORY_NAMES, value) ? CATEGORY_NAMES[value] : value);

/** ชื่อที่พิมพ์เองให้ตรงกับหมวดเดิมถ้าเป็นคำเดียวกัน */
export function categoryFrom(text) {
  const name = text.trim().replace(/\s+/g, ' ').slice(0, 30);
  return BASE_CATEGORIES.find((c) => CATEGORY_NAMES[c] === name || c.toLowerCase() === name.toLowerCase()) || name || GENERAL;
}

export const newNote = (now = new Date(), category = GENERAL) => ({
  id: null, title: '', content: '', category, color: dayColor(now), is_pinned: 0, is_list: 0,
});

export const isEmpty = (note) => !note.title.trim() && !note.content.trim();

// รายการที่ทำแล้วขึ้นต้นด้วย "✓ " ส่วนที่เหลือเป็นข้อความธรรมดา เปลี่ยนกลับเป็นโน้ตหรือแชร์แล้วยังอ่านรู้เรื่อง
const DONE = '✓ ';

export const readItems = (content) => content.split('\n').map((line) => (
  line.startsWith(DONE) ? { done: true, text: line.slice(DONE.length) } : { done: false, text: line }
));

export const writeItems = (items) => items.map((i) => (i.done ? DONE : '') + i.text).join('\n');

export function summary(note) {
  const items = note.is_list ? readItems(note.content).filter((i) => i.text.trim()) : [];
  const lines = note.content.split('\n').map((l) => l.trim()).filter(Boolean);
  if (note.title.trim()) return { title: note.title.trim(), text: lines.join('\n'), items };
  if (note.is_list) return { title: 'รายการ', text: '', items };
  return { title: lines[0] || '', text: lines.slice(1).join('\n'), items };
}

export const shareText = (note) => [note.title.trim(), note.content.trim()].filter(Boolean).join('\n\n');

export function filterNotes(notes, { search = '', category = null }) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return notes.filter((n) => {
    if (category && n.category !== category) return false;
    const text = `${n.title}\n${n.content}\n${categoryName(n.category)}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** แยกโน้ตปักหมุดไว้บนสุด ที่เหลือจัดกลุ่มตามวัน */
export function groupByDay(notes, sort) {
  const field = sort === 'updated' ? 'updated_at' : 'created_at';
  const sorted = [...notes].sort((a, b) => (b[field] || '').localeCompare(a[field] || '') || b.id - a.id);
  const pinned = sorted.filter((n) => n.is_pinned), groups = [];
  if (pinned.length) groups.push({ key: 'pinned', notes: pinned });
  for (const note of sorted.filter((n) => !n.is_pinned)) {
    const key = (note[field] || '').slice(0, 10);
    if (groups.at(-1)?.key !== key) groups.push({ key, date: parseStamp(note[field]), notes: [] });
    groups.at(-1).notes.push(note);
  }
  return groups;
}

export const packBackup = (notes, now = new Date()) => JSON.stringify({
  app: 'note-app',
  version: 2,
  exported_at: stamp(now),
  notes: notes.map(({ title, content, category, color, is_pinned, is_list, created_at, updated_at }) => (
    { title, content, category, color: colorKey(color), is_pinned, is_list, created_at, updated_at }
  )),
}, null, 1);

/** คืน null ถ้าไม่ใช่ไฟล์สำรองของแอปนี้ และข้ามโน้ตที่อ่านไม่ได้โดยไม่ทิ้งทั้งไฟล์ */
export function readBackup(text, now = new Date()) {
  let data;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return null; }
  if (data?.app !== 'note-app' || !Array.isArray(data.notes)) return null;
  const when = (value, fallback) => (typeof value === 'string' && parseStamp(value) ? value.slice(0, 19).replace('T', ' ') : fallback);
  const notes = [];
  for (const n of data.notes) {
    if (typeof n?.title !== 'string' || typeof n.content !== 'string' || isEmpty(n)) continue;
    const created = when(n.created_at, stamp(now));
    notes.push({
      title: n.title,
      content: n.content,
      category: typeof n.category === 'string' ? categoryFrom(n.category) : GENERAL,
      color: colorKey(n.color),
      is_pinned: n.is_pinned ? 1 : 0,
      is_list: n.is_list ? 1 : 0,
      created_at: created,
      updated_at: when(n.updated_at, created),
    });
  }
  return { notes, skipped: data.notes.length - notes.length };
}
