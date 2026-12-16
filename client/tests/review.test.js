import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calendarDays,
  ledgerDate,
  monthReview,
  ledgerCsv,
  duplicateOptions,
} from '../src/utils/review.js';

const entry = (date, type = 'expense', amount = 100) => ({
  date: date + 'T12:00:00',
  type,
  amount,
  accountId: 'bank',
  category: 'Food',
});
test('Calendar keeps transfers, corrections and card payments out of spending totals', () => {
  const txs = [
    'transfer',
    'credit_payment',
    'balance_adjustment',
    'income',
    'expense',
    'credit_expense',
  ].map((t) => entry('2024-02-29', t));
  const days = calendarDays([...txs, entry('2024-03-05')], '2024-02');
  assert.equal(days.length, 29);
  assert.deepEqual(days.at(-1), { day: 29, entries: txs, income: 100, expense: 200 });
  assert.equal(ledgerDate('2024-02-29T23:50:00Z', '2024-02'), '2024-02-29');
  assert.equal(ledgerDate('bad date', '2024-02'), '');
});
test('Current comparison uses equal day counts and allowance accounts for the whole ledger', () => {
  const review = monthReview(
    [entry('2026-03-01', 'income', 1000), entry('2026-03-28'), entry('2026-03-31')],
    [entry('2026-02-04')],
    '2026-03',
    300,
    new Date(2026, 2, 29),
  );
  assert.equal(review.end, 28);
  assert.equal(review.period.expense, 100);
  assert.equal(review.before.expense, 100);
  assert.equal(review.full.expense, 200);
  assert.equal(review.savings, 80);
  assert.equal(review.remainingDays, 3);
  assert.equal(review.allowance, 33.33);
});
test('Completed months include every day, including a longer preceding December', () => {
  const review = monthReview(
    [entry('2026-01-12')],
    [entry('2025-12-31')],
    '2026-01',
    100,
    new Date(2026, 1, 2),
  );
  assert.equal(review.prior, '2025-12');
  assert.equal(review.before.expense, 100);
  assert.equal(review.peak.day, 12);
  assert.equal(review.savings, null);
  assert.equal(review.allowance, null);
});
test('Unavailable previous data is distinct from zero spend, overspending leaves no allowance', () => {
  const review = monthReview([entry('2026-03-03')], null, '2026-03', 10, new Date(2026, 2, 9));
  assert.equal(review.before, null);
  assert.equal(review.allowance, 0);
});
test('Copy carries draft fields only and skips invalid or linked transactions', () => {
  const accounts = { bank: { name: 'Bank' }, card: { name: 'Card' } };
  const tx = { ...entry('2026-01-01'), note: 'Lunch', _id: 'old' };
  assert.deepEqual(duplicateOptions(tx, accounts), {
    mode: 'expense',
    accountId: 'bank',
    defaultAmount: 100,
    defaultCategory: 'Food',
    defaultNote: 'Lunch',
    duplicate: true,
  });
  for (const patch of [
    { category: 'Debt' },
    { type: 'adjustment' },
    { pendingSync: true },
    { accountId: 'gone' },
    { amount: 0 },
  ])
    assert.equal(duplicateOptions({ ...tx, ...patch }, accounts), null);
  const transfer = { ...tx, type: 'credit_payment', fromAccountId: 'bank', toAccountId: 'card' };
  assert.equal(duplicateOptions(transfer, accounts).mode, 'transfer');
  assert.equal(duplicateOptions({ ...transfer, toAccountId: 'gone' }, accounts), null);
});
test('CSV protects formula-like text and preserves quotes, line breaks and sync status', () => {
  const csv = ledgerCsv([{ ...entry('2026-01-01'), note: '  =SUM("a",1)\nline', pendingSync: true }], {
    bank: { name: '@account' },
  });
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes(`"'@account"`));
  assert.ok(csv.includes(`"'  =SUM(""a"",1)\nline","Waiting to sync"`));
});
