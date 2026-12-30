import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { COLORS, colorKey, dayLabel, parseStamp, shortDate, stamp } from '../src/days.js';
import * as store from '../src/db.js';
import { categoryFrom, categoryName, filterNotes, groupByDay, newNote, packBackup, readBackup, readItems, summary, writeItems } from '../src/notes.js';
import { createSaver } from '../src/saver.js';

/** SQLite ใน Node ที่มีหน้าตาเหมือน expo-sqlite */
function open() {
  const raw = new DatabaseSync(':memory:');
  const db = {
    raw,
    execAsync: async (sql) => raw.exec(sql),
    runAsync: async (sql, args = []) => { const r = raw.prepare(sql).run(...args); return { lastInsertRowId: Number(r.lastInsertRowid), changes: r.changes }; },
    getAllAsync: async (sql, args = []) => raw.prepare(sql).all(...args).map((r) => ({ ...r })),
    getFirstAsync: async (sql, args = []) => raw.prepare(sql).get(...args) ?? null,
    withTransactionAsync: async (work) => { raw.exec('BEGIN'); try { await work(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; } },
  };
  return db;
}
const fresh = async () => { const db = open(); await store.migrate(db); return db; };
const note = (more) => ({ ...newNote(new Date(2026, 11, 23)), ...more });

test('เปิดฐานข้อมูลของเวอร์ชัน 1 แล้วโน้ตอยู่ครบ', async () => {
  const db = open();
  db.raw.exec(`CREATE TABLE notes (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL, category TEXT DEFAULT 'General',
    color TEXT DEFAULT '#6C63FF', is_pinned INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now','localtime')), updated_at TEXT DEFAULT (datetime('now','localtime')));
    INSERT INTO notes (title, content, category, color, is_pinned) VALUES ('เก่า', 'เนื้อหา', 'Work', '#FFE66D', 1);
    INSERT INTO notes (title, content, category) VALUES ('ไม่มีหมวด', 'x', NULL);`);
  await store.migrate(db);
  await store.migrate(db);
  const [a, b] = await store.getNotes(db);
  assert.deepEqual([a.title, a.content, a.category, a.is_pinned, a.is_list, a.deleted_at], ['เก่า', 'เนื้อหา', 'Work', 1, 0, null]);
  assert.equal(colorKey(a.color), 'mon');
  assert.ok(parseStamp(a.created_at));
  assert.equal(b.category, 'General');
});

test('สีเดิมสิบสีมีสีใหม่ทุกสี และค่าแปลกไม่ทำให้พัง', () => {
  for (const c of ['#6C63FF', '#FF6B6B', '#4ECDC4', '#FFE66D', '#A8E6CF', '#FF8A5C', '#F38181', '#AA96DA', '#95E1D3', '#FCE38A']) assert.notEqual(colorKey(c), 'plain');
  for (const c of [null, undefined, '', 'red', '__proto__']) assert.equal(colorKey(c), 'plain');
  assert.equal(newNote(new Date(2026, 11, 23)).color, 'wed');
});

test('ตัวหนังสืออ่านออกบนกระดาษทุกสี', () => {
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const c of COLORS) {
    assert.ok(ratio(c.light, '#1B1A2E') >= 7, `${c.key} light ${ratio(c.light, '#1B1A2E')}`);
    assert.ok(ratio(c.dark, '#FFFFFF') >= 7, `${c.key} dark ${ratio(c.dark, '#FFFFFF')}`);
  }
});

test('วันที่', () => {
  const now = new Date(2026, 11, 23, 14, 5, 9);
  assert.equal(stamp(now), '2026-12-23 14:05:09');
  assert.deepEqual(parseStamp(stamp(now)), now);
  for (const bad of [null, '', 'x', '2026-13-01 00:00:00', '2026-02-31 00:00:00', '2026-01-01 25:00:00']) assert.equal(parseStamp(bad), null, String(bad));
  assert.deepEqual(dayLabel(now, now), { number: '23', day: 'พ.', month: 'ธ.ค.', full: 'วันพุธที่ 23 ธันวาคม 2569' });
  assert.equal(dayLabel(new Date(2025, 0, 5), now).month, 'ม.ค. 68');
  assert.equal(shortDate(now, now), 'วันนี้ 14:05');
});

test('ค้นหาหลายคำ ไม่ถือ % เป็นอักขระพิเศษ และค้นชื่อหมวดได้', () => {
  const notes = [note({ id: 1, title: 'Milk', content: 'ลด 50%' }), note({ id: 2, title: 'ประชุม', content: 'วันศุกร์ บ่าย', category: 'Work' })];
  const ids = (options) => filterNotes(notes, options).map((n) => n.id);
  assert.deepEqual(ids({ search: '%' }), [1]);
  assert.deepEqual(ids({ search: ' บ่าย  ประชุม ' }), [2]);
  assert.deepEqual(ids({ search: 'milk' }), [1]);
  assert.deepEqual(ids({ search: 'งาน' }), [2]);
  assert.deepEqual(ids({ category: 'Work', search: 'milk' }), []);
});

test('จัดกลุ่มตามวัน ปักหมุดอยู่บนสุด', () => {
  const at = (id, created_at, updated_at = created_at, is_pinned = 0) => note({ id, created_at, updated_at, is_pinned });
  const notes = [at(1, '2026-12-20 10:00:00', '2026-12-23 09:00:00'), at(2, '2026-12-22 10:00:00'), at(3, '2026-12-22 11:00:00'), at(4, '2026-01-01 10:00:00', undefined, 1)];
  const shape = (sort) => groupByDay(notes, sort).map((g) => [g.key, g.notes.map((n) => n.id)]);
  assert.deepEqual(shape('created'), [['pinned', [4]], ['2026-12-22', [3, 2]], ['2026-12-20', [1]]]);
  assert.deepEqual(shape('updated'), [['pinned', [4]], ['2026-12-23', [1]], ['2026-12-22', [3, 2]]]);
  assert.deepEqual(groupByDay([], 'created'), []);
});

test('รายการติ๊กแปลงไปกลับได้ และหัวข้อย่อถูก', () => {
  const text = 'นม\n✓ ไข่\n';
  assert.deepEqual(readItems(text), [{ done: false, text: 'นม' }, { done: true, text: 'ไข่' }, { done: false, text: '' }]);
  assert.equal(writeItems(readItems(text)), text);
  assert.equal(summary(note({ content: '\nบรรทัดแรก\nต่อ' })).title, 'บรรทัดแรก');
  assert.equal(summary(note({ content: '\nบรรทัดแรก\nต่อ' })).text, 'ต่อ');
  assert.equal(summary(note({ content: text, is_list: 1 })).items.length, 2);
});

test('หมวด', () => {
  assert.equal(categoryFrom(' งาน '), 'Work');
  assert.equal(categoryFrom('work'), 'Work');
  assert.equal(categoryFrom('  '), 'General');
  assert.equal(categoryFrom('ทริป   ญี่ปุ่น'), 'ทริป ญี่ปุ่น');
  assert.equal(categoryName('constructor'), 'constructor');
});

test('บันทึกอัตโนมัติไม่สร้างซ้ำ และทิ้งโน้ตว่าง', async () => {
  const db = await fresh(), saver = createSaver(db, note(), { wait: 5 });
  saver.change(note({ title: 'ก' }));
  saver.flush();
  saver.change(note({ title: 'กข' }));
  saver.flush();
  saver.change(note({ title: 'กขค' }));
  const { ok, id } = await saver.close();
  assert.ok(ok);
  assert.deepEqual((await store.getNotes(db)).map((n) => [n.id, n.title]), [[id, 'กขค']]);
  const again = createSaver(db, (await store.getNotes(db))[0]);
  again.change(note({ title: ' ' }));
  await again.close();
  assert.equal((await store.getNotes(db)).length, 0);
  assert.deepEqual(await createSaver(db, note()).close(), { ok: true, id: null });
});

test('บันทึกไม่สำเร็จต้องบอก และลองใหม่ได้', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const db = await fresh(), seen = [], run = db.runAsync;
  const saver = createSaver(db, note(), { onStatus: (s) => seen.push(s) });
  db.runAsync = async () => { throw new Error('disk full'); };
  saver.change(note({ title: 'สำคัญ' }));
  assert.equal((await saver.close()).ok, false);
  db.runAsync = run;
  assert.equal((await saver.close()).ok, true);
  assert.deepEqual(seen, ['error', 'saved']);
  assert.equal((await store.getNotes(db))[0].title, 'สำคัญ');
});

test('เปลี่ยนสีไม่เปลี่ยนเวลาแก้ แต่แก้ข้อความเปลี่ยน', async () => {
  const db = await fresh(), old = '2026-01-01 08:00:00';
  const id = await store.addNote(db, note({ title: 'ก', created_at: old, updated_at: old }));
  await store.updateNote(db, id, note({ title: 'ก', color: 'sun', is_pinned: 1 }));
  let [n] = await store.getNotes(db);
  assert.deepEqual([n.updated_at, n.color, n.is_pinned], [old, 'sun', 1]);
  await store.updateNote(db, id, note({ title: 'ข' }));
  [n] = await store.getNotes(db);
  assert.notEqual(n.updated_at, old);
  assert.equal(n.created_at, old);
});

test('ถังขยะ กู้คืน และล้างเองหลัง 30 วัน', async () => {
  const db = await fresh(), id = await store.addNote(db, note({ title: 'ก' })), old = await store.addNote(db, note({ title: 'เก่า' }));
  await store.trashNote(db, id);
  await store.trashNote(db, old);
  assert.equal((await store.getNotes(db)).length, 0);
  await store.restoreNote(db, id);
  assert.equal((await store.getNotes(db))[0].title, 'ก');
  await store.trashNote(db, id);
  await db.runAsync('UPDATE notes SET deleted_at = ? WHERE id = ?', [stamp(new Date(Date.now() - 31 * 864e5)), old]);
  await store.migrate(db);
  assert.deepEqual((await store.getTrash(db)).map((n) => n.id), [id]);
  await store.emptyTrash(db);
  assert.equal((await store.getTrash(db)).length, 0);
});

test('สำรองแล้วกู้คืนได้ครบ กู้ซ้ำไม่เพิ่ม และไฟล์แปลกไม่ทำให้พัง', async () => {
  const a = await fresh(), b = await fresh();
  await store.addNote(a, note({ title: 'ก "คำพูด"', content: 'บรรทัด\n😀', is_list: 1, is_pinned: 1, category: 'ทริป', created_at: '2026-01-02 03:04:05', updated_at: '2026-01-03 03:04:05' }));
  await store.addNote(a, note({ title: 'ข' }));
  const text = packBackup(await store.getNotes(a)), { notes, skipped } = readBackup('\uFEFF' + text);
  assert.equal(skipped, 0);
  assert.equal(await store.importNotes(b, notes), 2);
  assert.equal(await store.importNotes(b, notes), 0);
  assert.equal(packBackup(await store.getNotes(b), new Date(0)), packBackup(await store.getNotes(a), new Date(0)));
  for (const bad of ['', '{', 'null', '[]', '{"notes":[]}', '{"app":"note-app"}']) assert.equal(readBackup(bad), null, bad);
  const odd = readBackup(JSON.stringify({ app: 'note-app', notes: [null, 1, { title: 1, content: '' }, { title: '', content: ' ' }, { title: 'ok', content: '', color: {}, category: 5, created_at: 'x' }] }));
  assert.equal(odd.notes.length, 1);
  assert.equal(odd.skipped, 4);
  assert.ok(parseStamp(odd.notes[0].created_at));
});
