import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFlow, spendingSlices, axisAmount } from '../src/utils/overview.js';

const now = new Date('2026-03-09T12:00:00');
const row = (type, amount, date = '2026-03-02T12:00:00') => ({ type, amount, date });
test('cash flow includes card spending once and excludes repayments, transfers and adjustments', () => {
  const flow = buildFlow(
    [
      row('income', 500),
      row('expense', 20.5),
      row('credit_expense', 50),
      row('credit_payment', 50),
      row('balance_update', -50),
      row('transfer', 420),
      row('expense', 5, '2026-03-04T12:00:00'),
    ],
    '2026-03',
    now,
  );
  assert.equal(flow.length, 9);
  assert.equal(flow[1].expense, 70.5);
  assert.deepEqual(flow[8], { day: 9, income: 0, expense: 0, received: 500, spent: 75.5 });
});
test('month length, leap day, zero activity and scheduled entries', () => {
  assert.equal(buildFlow([], '2024-02', now).length, 29);
  assert.equal(buildFlow([], '2026-02', now).length, 28);
  const flow = buildFlow([row('income', 350, '2026-03-23T12:00:00')], '2026-03', now);
  assert.equal(flow.length, 23);
  assert.equal(flow[22].received, 350);
});
test('month-end UTC transactions are retained when local time has rolled over', () => {
  const flow = buildFlow([row('expense', 100, '2026-02-28T22:30:00Z')], '2026-02', now);
  assert.equal(flow.at(-1).spent, 100);
});
test('the donut represents the whole expense total even with many custom categories', () => {
  const entries = Array.from({ length: 13 }, (_, i) => ['Category ' + i, 13 - i]);
  const slices = spendingSlices(entries);
  assert.equal(slices.length, 5);
  assert.equal(
    slices.reduce((n, [, amount]) => n + amount, 0),
    91,
  );
  assert.deepEqual(spendingSlices([]), []);
});
test('chart labels use INR scales', () => {
  assert.deepEqual([0, 250, 1000, 12500, 250000, 10000000].map(axisAmount), [
    '₹0',
    '₹250',
    '₹1K',
    '₹12.5K',
    '₹2.5L',
    '₹1Cr',
  ]);
});
