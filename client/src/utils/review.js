import { monthKey, shiftMonth } from './format.js';
import { toLocalDateKey } from './dates.js';

export function daysInMonth(month) {
  const [year, number] = month.split('-').map(Number);
  return new Date(year, number, 0).getDate();
}

// Match the server's UTC month at the edges, and the local ledger everywhere else.
export function ledgerDate(value, month) {
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) return '';
  const local = toLocalDateKey(timestamp);
  if (local.startsWith(month)) return local;
  const utc = timestamp.toISOString().slice(0, 10);
  return utc.startsWith(month) ? utc : '';
}

export function calendarDays(txs, month) {
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => ({
    day: i + 1,
    income: 0,
    expense: 0,
    entries: [],
  }));
  for (const tx of txs) {
    const date = ledgerDate(tx.date, month);
    if (!date) continue;
    const day = days[Number(date.slice(-2)) - 1];
    day.entries.push(tx);
    const amount = Number(tx.amount) || 0;
    if (tx.type === 'income') day.income += amount;
    if (tx.type === 'expense' || tx.type === 'credit_expense') day.expense += amount;
  }
  return days;
}

function totals(days, end) {
  let income = 0,
    expense = 0;
  for (const day of days.slice(0, end)) {
    income += day.income;
    expense += day.expense;
  }
  return { income, expense, net: income - expense };
}

export function monthReview(txs, previous, month, budget, now = new Date()) {
  const prior = shiftMonth(month, -1);
  const current = month === monthKey(now);
  const end = current ? Math.min(now.getDate(), daysInMonth(prior)) : undefined;
  const days = calendarDays(txs, month);
  const period = totals(days, end);
  const before = previous ? totals(calendarDays(previous, prior), end) : null;
  const full = totals(days);
  const remainingDays = days.length - now.getDate() + 1;
  const allowance =
    current && budget > 0
      ? Math.floor((Math.max(0, budget - full.expense) / remainingDays) * 100) / 100
      : null;
  const savings = full.income > 0 ? (100 * full.net) / full.income : null;
  const peak = days.reduce((best, d) => (d.expense > best.expense ? d : best), days[0]);
  return { prior, period, before, full, savings, allowance, remainingDays, end, peak };
}

export function duplicateOptions(tx, accounts) {
  if (tx.pendingSync || tx.category === 'Debt' || !(Number(tx.amount) > 0)) return null;
  const options = {
    defaultNote: tx.note || '',
    defaultAmount: tx.amount,
    defaultCategory: tx.category,
    duplicate: true,
  };
  if (['transfer', 'credit_payment'].includes(tx.type)) {
    if (!accounts[tx.fromAccountId] || !accounts[tx.toAccountId]) return null;
    return {
      ...options,
      mode: 'transfer',
      fromAccountId: tx.fromAccountId,
      toAccountId: tx.toAccountId,
    };
  }
  if (!['expense', 'credit_expense', 'income'].includes(tx.type) || !accounts[tx.accountId]) return null;
  return { ...options, mode: tx.type === 'income' ? 'income' : 'expense', accountId: tx.accountId };
}

function cell(value) {
  // Treat free text as data in spreadsheet programs, even with leading spaces.
  let text = String(value ?? '');
  if (typeof value === 'string' && /^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function ledgerCsv(txs, accounts) {
  const rows = [
    [
      'Local date',
      'Time (UTC)',
      'Type',
      'Category',
      'Account / From',
      'To',
      'Amount (INR)',
      'Note',
      'Status',
    ],
  ];
  for (const tx of txs) {
    rows.push([
      toLocalDateKey(tx.date),
      new Date(tx.date).toISOString(),
      tx.type,
      tx.category,
      tx.accountName || tx.fromAccountName || accounts[tx.accountId || tx.fromAccountId]?.name,
      tx.toAccountName || accounts[tx.toAccountId]?.name,
      Number(tx.amount) || 0,
      tx.note,
      tx.pendingSync ? 'Waiting to sync' : 'Recorded',
    ]);
  }
  return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n');
}
