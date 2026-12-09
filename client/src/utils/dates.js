/** Small date helpers (no date-fns) — avoids bundler issues from incomplete installs */

export function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}

export function endOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function startOfYear(d) {
  return new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0);
}

export function endOfYear(d) {
  return new Date(d.getFullYear(), 11, 31, 23, 59, 59, 999);
}

export function subDays(d, n) {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() - n);
  return x;
}

export function subMonths(d, n) {
  const x = new Date(d.getTime());
  x.setMonth(x.getMonth() - n);
  return x;
}

/** e.g. "April 2026" */
export function formatMonthLong(d) {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(d);
}

/** e.g. "19 Apr 2026" */
export function formatMediumDate(d) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

/** Local YYYY-MM-DD for <input type="date"> and day grouping */
export function toLocalDateKey(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** e.g. "Today", "Yesterday", or "Mon, 18 Nov" */
export function formatActivityDayLabel(dateKey) {
  const todayKey = toLocalDateKey(new Date());
  if (dateKey === todayKey) return 'Today';
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (dateKey === toLocalDateKey(yest)) return 'Yesterday';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const currentYear = new Date().getFullYear();
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(y !== currentYear ? { year: 'numeric' } : {}),
  }).format(dt);
}

/** e.g. "30 Nov" for monthKey "2026-11" */
export function formatMonthEndDay(monthStr) {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return '';
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(y, m, 0);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(lastDay);
}

/** e.g. "Due 15th" */
export function formatOrdinalDay(day) {
  const n = Number(day);
  if (!n || Number.isNaN(n)) return '—';
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}
