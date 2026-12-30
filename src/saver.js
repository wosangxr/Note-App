import { addNote, deleteNote, updateNote } from './db.js';
import { isEmpty } from './notes.js';

const same = (a, b) => ['title', 'content', 'category', 'color', 'is_pinned', 'is_list'].every((k) => a[k] === b[k]);

/** บันทึกอัตโนมัติ เขียนลงฐานข้อมูลทีละครั้งตามลำดับ โน้ตใหม่จึงไม่ถูกสร้างซ้ำแม้พิมพ์เร็ว */
export function createSaver(db, note, { wait = 400, onStatus = () => {} } = {}) {
  let id = note.id, saved = note, next = note, timer = null, queue = Promise.resolve();

  const write = async () => {
    const draft = next;
    if (same(draft, saved) || (!id && isEmpty(draft))) return true;
    try {
      if (id) await updateNote(db, id, draft);
      else id = await addNote(db, draft);
      saved = draft;
      onStatus('saved');
      return true;
    } catch (error) {
      console.warn('บันทึกโน้ตไม่สำเร็จ', error);
      onStatus('error');
      return false;
    }
  };

  const flush = () => {
    clearTimeout(timer);
    queue = queue.then(write);
    return queue;
  };

  return {
    change(draft) {
      next = draft;
      clearTimeout(timer);
      timer = setTimeout(flush, wait);
    },
    flush,
    /** คืน { ok, id } โน้ตที่ว่างเปล่าไม่ต้องเก็บ */
    async close() {
      if (!(await flush())) return { ok: false, id };
      if (id && isEmpty(next)) {
        await deleteNote(db, id);
        id = null;
      }
      return { ok: true, id };
    },
  };
}
