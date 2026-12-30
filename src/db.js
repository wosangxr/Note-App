import { stamp } from './days.js';

export const TRASH_DAYS = 30;

export async function migrate(db) {
  await db.execAsync('PRAGMA journal_mode = WAL');
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT DEFAULT 'General',
      color TEXT DEFAULT '#6C63FF',
      is_pinned INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  const columns = (await db.getAllAsync('PRAGMA table_info(notes)')).map((c) => c.name);
  if (!columns.includes('is_list')) await db.execAsync('ALTER TABLE notes ADD COLUMN is_list INTEGER NOT NULL DEFAULT 0');
  if (!columns.includes('deleted_at')) await db.execAsync('ALTER TABLE notes ADD COLUMN deleted_at TEXT');
  const limit = new Date();
  limit.setDate(limit.getDate() - TRASH_DAYS);
  await db.runAsync('DELETE FROM notes WHERE deleted_at < ?', [stamp(limit)]);
}

const FIELDS = "id, title, content, COALESCE(category, 'General') AS category, color, COALESCE(is_pinned, 0) AS is_pinned, is_list, created_at, updated_at, deleted_at";

export const getNotes = (db) => db.getAllAsync(`SELECT ${FIELDS} FROM notes WHERE deleted_at IS NULL`);
export const getTrash = (db) => db.getAllAsync(`SELECT ${FIELDS} FROM notes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC, id DESC`);

export async function addNote(db, n) {
  const now = stamp();
  const result = await db.runAsync(
    'INSERT INTO notes (title, content, category, color, is_pinned, is_list, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [n.title, n.content, n.category, n.color, n.is_pinned, n.is_list, n.created_at || now, n.updated_at || now],
  );
  return result.lastInsertRowId;
}

/** เวลาแก้ล่าสุดเปลี่ยนเฉพาะเมื่อข้อความเปลี่ยน การปักหมุดหรือเปลี่ยนสีไม่นับ */
export const updateNote = (db, id, n) => db.runAsync(
  `UPDATE notes SET updated_at = CASE WHEN title = ? AND content = ? THEN updated_at ELSE ? END,
     title = ?, content = ?, category = ?, color = ?, is_pinned = ?, is_list = ? WHERE id = ?`,
  [n.title, n.content, stamp(), n.title, n.content, n.category, n.color, n.is_pinned, n.is_list, id],
);

export const setPinned = (db, id, pinned) => db.runAsync('UPDATE notes SET is_pinned = ? WHERE id = ?', [pinned ? 1 : 0, id]);
export const trashNote = (db, id) => db.runAsync('UPDATE notes SET deleted_at = ? WHERE id = ?', [stamp(), id]);
export const restoreNote = (db, id) => db.runAsync('UPDATE notes SET deleted_at = NULL WHERE id = ?', [id]);
export const deleteNote = (db, id) => db.runAsync('DELETE FROM notes WHERE id = ?', [id]);
export const emptyTrash = (db) => db.runAsync('DELETE FROM notes WHERE deleted_at IS NOT NULL');

/** เพิ่มเฉพาะโน้ตที่ยังไม่มี กู้ไฟล์เดิมซ้ำจึงไม่ได้โน้ตซ้ำ */
export async function importNotes(db, notes) {
  const id = (n) => JSON.stringify([n.title, n.content, n.created_at]);
  const have = new Set((await getNotes(db)).map(id));
  let added = 0;
  await db.withTransactionAsync(async () => {
    for (const note of notes) {
      if (have.has(id(note))) continue;
      have.add(id(note));
      await addNote(db, note);
      added++;
    }
  });
  return added;
}

export async function getSetting(db, key, fallback) {
  return (await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', [key]))?.value ?? fallback;
}
export const setSetting = (db, key, value) => db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
