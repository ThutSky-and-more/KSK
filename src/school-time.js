const ZONE = 'Europe/Zurich';
const DAY = 86400000;
const swissDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
const offsetFormat = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, timeZoneName: 'longOffset' });
const dateOptions = { timeZone: ZONE, day: '2-digit', month: '2-digit', year: 'numeric' };
const dateFormat = new Intl.DateTimeFormat('de-CH', dateOptions);
const dateTimeFormat = new Intl.DateTimeFormat('de-CH', { ...dateOptions, hour: '2-digit', minute: '2-digit' });

function offsetAt(ms) {
  const name = offsetFormat.formatToParts(ms).find(part => part.type === 'timeZoneName').value;
  const [, sign, hours, minutes] = /^GMT([+-])(\d\d):(\d\d)$/.exec(name);
  return (sign === '+' ? 1 : -1) * (Number(hours) * 60 + Number(minutes)) * 60000;
}

// CMS dates carry a UTC offset. Older dates without one refer to the school's local time.
export function instant(value) {
  if (value instanceof Date) return Number.isFinite(+value) ? value : null;
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:?\d{2})?)?$/.exec(value.trim());
  if (!match) return null;
  const [, date, time = '00:00', offset] = match;
  const wall = Date.parse(date + 'T' + time + 'Z');
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, 10) !== date) return null;
  if (offset) {
    const ms = Date.parse(date + 'T' + time + offset);
    return Number.isFinite(ms) ? new Date(ms) : null;
  }
  // At an autumn clock change use the first occurrence. A skipped spring hour has no instant.
  for (const delta of [-DAY, DAY]) {
    const candidate = wall - offsetAt(wall + delta);
    if (candidate + offsetAt(candidate) === wall) return new Date(candidate);
  }
  return null;
}

export function schoolDay(value) {
  const d = instant(value);
  return d ? Date.parse(swissDate.format(d) + 'T00:00:00Z') / DAY : null;
}

export const dayKey = day => new Date(day * DAY).toISOString().slice(0, 10);
export const dateForDay = day => new Date(day * DAY);
export const weekday = day => dateForDay(day).getUTCDay();

export function formatDate(value, withTime = false) {
  const d = instant(value);
  if (!d) return '';
  const dateOnly = typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value.trim());
  return (withTime && !dateOnly ? dateTimeFormat : dateFormat).format(d);
}

export function relativeDate(value, now = new Date()) {
  const day = schoolDay(value);
  if (day === null) return '';
  const ago = schoolDay(now) - day;
  if (ago === 0) return 'hüt';
  if (ago === 1) return 'geschter';
  if (ago === -1) return 'morn';
  if (ago > 1 && ago < 7) return `vor ${ago} Täg`;
  if (ago < -1 && ago > -7) return `in ${-ago} Täg`;
  return formatDate(value);
}

export function holidayPeriod(entry) {
  const name = typeof entry?.name === 'string' ? entry.name.trim() : '';
  const start = schoolDay(entry?.start);
  const end = schoolDay(entry?.end);
  return name && start !== null && end !== null && start <= end ? { name, start, end } : null;
}

export function holidayPeriods(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.map(holidayPeriod).filter(Boolean).sort((a, b) => a.start - b.start || b.end - a.end);
}

function weekdaysInRange(first, last) {
  const length = last - first + 1;
  let count = Math.floor(length / 7) * 5;
  for (let i = 0; i < length % 7; i++) {
    if (![0, 6].includes(weekday(first + i))) count++;
  }
  return count;
}

// Count future weekdays through the last school day, subtracting overlapping closures only once.
export function schoolDaysLeft(today, firstDay, lastDay, freeDays, holidays = []) {
  const first = Math.max(today + 1, firstDay ?? today + 1);
  if (lastDay < first) return 0;
  const closures = [...holidays, ...Array.from(freeDays, day => ({ start: day, end: day }))];
  closures.sort((a, b) => a.start - b.start);
  let count = weekdaysInRange(first, lastDay);
  let cursor = first;
  for (const period of closures) {
    if (period.start > lastDay) break;
    const start = Math.max(cursor, period.start);
    const end = Math.min(lastDay, period.end);
    if (start > end) continue;
    count -= weekdaysInRange(start, end);
    cursor = end + 1;
  }
  return count;
}

export function countdownParts(target, now) {
  const seconds = Math.max(0, Math.ceil((target - now) / 1000));
  const pad = value => String(value).padStart(2, '0');
  return {
    days: String(Math.floor(seconds / 86400)),
    hours: pad(Math.floor(seconds / 3600) % 24),
    minutes: pad(Math.floor(seconds / 60) % 60),
    seconds: pad(seconds % 60),
  };
}

// Posts use Swiss calendar dates, including the date-only entries from the CMS.
export function recentPosts(posts, now = new Date()) {
  const today = schoolDay(now);
  return posts.filter(post => {
    const day = schoolDay(post.date);
    return day !== null && day >= today - 7 && day <= today;
  });
}

export function weeklyFlashbacks(posts, now = new Date()) {
  const today = schoolDay(now);
  const friday = today - (weekday(today) + 2) % 7;
  const eligible = posts.filter(post => {
    const day = schoolDay(post.date);
    return day !== null && day <= friday;
  });
  function pick(items, suffix) {
    const preferred = items.filter(post => post.flashback);
    const pool = preferred.length ? preferred : items;
    let hash = 0;
    for (const char of dayKey(friday) + suffix) hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
    return pool.length ? pool[Math.abs(hash) % pool.length] : null;
  }
  const week = pick(eligible.filter(post => schoolDay(post.date) > friday - 7), 'week');
  const archive = pick(eligible.filter(post => post.id !== week?.id), 'archive') || week;
  return { week, archive, friday };
}
