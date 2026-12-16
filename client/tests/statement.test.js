import test from 'node:test';
import assert from 'node:assert/strict';
import { statementAccounts } from '../src/utils/pdfExport.js';

const accounts = ['cash', 'bank', 'card'].map((_id) => ({ _id }));
test('Withdrawals and repayments after an account’s last purchase update both sides', () => {
  const transactions = [
    {
      type: 'expense',
      accountId: 'cash',
      amount: 2000,
      accountRunningBalance: 2000,
      runningBalanceAccountId: 'cash',
    },
    {
      type: 'credit_expense',
      accountId: 'card',
      amount: 2200,
      accountRunningBalance: 6200,
      runningBalanceAccountId: 'card',
    },
    {
      type: 'credit_payment',
      fromAccountId: 'bank',
      toAccountId: 'card',
      amount: 4000,
      accountRunningBalance: 76000,
      runningBalanceAccountId: 'bank',
    },
    {
      type: 'transfer',
      fromAccountId: 'bank',
      toAccountId: 'cash',
      amount: 5000,
      accountRunningBalance: 71000,
      runningBalanceAccountId: 'bank',
    },
  ]
    .map((tx, i) => ({ ...tx, date: '2026-12-10', _id: String(i) }))
    .reverse();
  const rows = statementAccounts({ transactions }, accounts);
  assert.deepEqual(
    rows.map((r) => r.opening),
    [4000, 80000, 4000],
  );
  assert.deepEqual(
    rows.map((r) => r.closing),
    [7000, 71000, 2200],
  );
});
test('Unreported historic balances stay unavailable until the month opening is provided', () => {
  const bundle = {
    transactions: [{ type: 'transfer', fromAccountId: 'bank', toAccountId: 'cash', amount: 500 }],
  };
  assert.equal(statementAccounts(bundle, accounts)[0].closing, null);
  assert.equal(statementAccounts(bundle, accounts, { cash: 0 })[0].closing, 500);
  assert.equal(
    statementAccounts({ ...bundle, accountId: 'cash', openingBalance: 800 }, accounts)[0].closing,
    1300,
  );
});
