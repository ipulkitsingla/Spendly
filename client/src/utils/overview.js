import { toLocalDateKey } from './dates.js';

export const flowColors = ['#2864f5', '#f07c51'];
export const palette = [
  '#2762ee',
  '#54b9fa',
  '#9381ef',
  '#ff9c69',
  '#36b7bc',
  '#e68ba9',
  '#a4b4d9',
  '#4863ab',
];

export function spendingSlices(entries, limit = 5) {
  if (entries.length <= limit) return entries;
  const omitted = entries.slice(limit - 1);
  return [
    ...entries.slice(0, limit - 1),
    ['Remaining', omitted.reduce((sum, entry) => sum + entry[1], 0)],
  ];
}

// Use local calendar days, just like the ledger. Transfers and balance corrections are not cash flow.
export function buildFlow(transactions, month, now = new Date()) {
  const [year, number] = month.split('-').map(Number);
  const end = new Date(year, number, 0).getDate();
  const today = toLocalDateKey(now);
  let last = month === today.slice(0, 7) ? now.getDate() : end;
  const days = Array.from({ length: end }, (_, i) => ({ day: i + 1, income: 0, expense: 0 }));
  for (const tx of transactions) {
    const timestamp = new Date(tx.date);
    if (!Number.isFinite(timestamp.getTime())) continue;
    let date = toLocalDateKey(timestamp);
    // API months use UTC. Retain transactions that cross a month boundary in local time.
    if (date.slice(0, 7) !== month) date = timestamp.toISOString().slice(0, 10);
    if (date.slice(0, 7) !== month) continue;
    const day = Number(date.slice(-2));
    const type = tx.type === 'credit_expense' ? 'expense' : tx.type;
    if (type !== 'income' && type !== 'expense') continue;
    last = Math.max(last, day);
    days[day - 1][type] += Number(tx.amount) || 0;
  }
  let received = 0,
    spent = 0;
  return days.slice(0, last).map((row) => {
    received += row.income;
    spent += row.expense;
    return { ...row, received, spent };
  });
}

export function axisAmount(value) {
  const scale = [
    [1e7, 'Cr'],
    [1e5, 'L'],
    [1e3, 'K'],
  ].find(([factor]) => Math.abs(value) >= factor);
  if (!scale) return '₹' + Number(value.toFixed(2));
  return '₹' + Number((value / scale[0]).toFixed(2)) + scale[1];
}
