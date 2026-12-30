// สีประจำวันของไทย และการเขียนวันที่

const DAY_NAMES = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const DAY_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

const KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** สีกระดาษ เรียงจากวันอาทิตย์ และปิดท้ายด้วยแบบไม่ใช้สี */
export const COLORS = [
  { key: 'sun', name: 'แดง วันอาทิตย์', light: '#FF948A', dark: '#74292B' },
  { key: 'mon', name: 'เหลือง วันจันทร์', light: '#FFD84D', dark: '#5F4B0C' },
  { key: 'tue', name: 'ชมพู วันอังคาร', light: '#FFABD2', dark: '#702F53' },
  { key: 'wed', name: 'เขียว วันพุธ', light: '#84DB90', dark: '#1D5631' },
  { key: 'thu', name: 'ส้ม วันพฤหัสบดี', light: '#FFAF66', dark: '#703F13' },
  { key: 'fri', name: 'ฟ้า วันศุกร์', light: '#8FCBFF', dark: '#1D4B76' },
  { key: 'sat', name: 'ม่วง วันเสาร์', light: '#C7ACFF', dark: '#4A347F' },
  { key: 'plain', name: 'ไม่ใช้สี', light: '#E7E8F1', dark: '#35334F' },
];

// สีสิบสีของเวอร์ชัน 1 เทียบกับสีประจำวันที่ใกล้ที่สุด
const OLD_COLORS = new Map(Object.entries({
  '#6c63ff': 'sat', '#ff6b6b': 'sun', '#4ecdc4': 'wed', '#ffe66d': 'mon', '#a8e6cf': 'wed',
  '#ff8a5c': 'thu', '#f38181': 'tue', '#aa96da': 'sat', '#95e1d3': 'fri', '#fce38a': 'mon',
}));

export function colorKey(value) {
  if (COLORS.some((c) => c.key === value)) return value;
  return OLD_COLORS.get(String(value).toLowerCase()) || 'plain';
}

export function paper(value, dark) {
  const color = COLORS.find((c) => c.key === colorKey(value));
  return dark ? color.dark : color.light;
}

export const dayColor = (date) => KEYS[date.getDay()];

const two = (n) => String(n).padStart(2, '0');

/** เวลาเครื่องแบบเดียวกับที่เวอร์ชัน 1 เก็บ: 2026-12-23 14:05:00 */
export function stamp(date = new Date()) {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
}

/** อ่านเวลาทีละส่วน เพราะ new Date("2026-12-23 14:05:00") ให้ผลไม่เหมือนกันในทุกเครื่อง */
export function parseStamp(text) {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/.exec(text || '');
  if (!m) return null;
  const date = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  return date.getMonth() === +m[2] - 1 && +m[4] < 24 && +m[5] < 60 ? date : null;
}

export const longDate = (date) => `วัน${DAY_NAMES[date.getDay()]}ที่ ${date.getDate()} ${MONTHS[date.getMonth()]}`;

export function dayLabel(date, now = new Date()) {
  const month = MONTHS_SHORT[date.getMonth()];
  return {
    number: String(date.getDate()),
    day: DAY_SHORT[date.getDay()],
    month: date.getFullYear() === now.getFullYear() ? month : `${month} ${(date.getFullYear() + 543) % 100}`,
    full: `${longDate(date)} ${date.getFullYear() + 543}`,
  };
}

export const clock = (date) => `${two(date.getHours())}:${two(date.getMinutes())}`;

export function shortDate(date, now = new Date()) {
  if (stamp(date).slice(0, 10) === stamp(now).slice(0, 10)) return `วันนี้ ${clock(date)}`;
  const { number, month } = dayLabel(date, now);
  return `${number} ${month}`;
}
