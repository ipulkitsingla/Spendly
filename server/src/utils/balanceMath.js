/** Net-worth delta (all accounts) from a single transaction */
export function netWorthDelta(tx) {
  if (tx.type === 'income') return tx.amount;
  if (tx.type === 'expense') return -tx.amount;
  if (tx.type === 'credit_expense') return -tx.amount;
  if (tx.type === 'balance_update') return tx.amount;
  return 0;
}

/** Non-credit (cash & bank) balance delta from a single transaction */
export function cashAndBankDelta(tx, accountMap = {}) {
  const isCredit = (id) => (id ? accountMap[id.toString()]?.type === 'credit' : false);
  if (tx.type === 'income') return isCredit(tx.accountId) ? 0 : tx.amount;
  if (tx.type === 'expense') return isCredit(tx.accountId) ? 0 : -tx.amount;
  if (tx.type === 'balance_update') return isCredit(tx.accountId) ? 0 : tx.amount;
  if (tx.type === 'credit_payment') {
    let delta = 0;
    if (!isCredit(tx.fromAccountId)) delta -= tx.amount;
    if (!isCredit(tx.toAccountId)) delta += tx.amount;
    return delta;
  }
  if (tx.type === 'transfer') {
    let delta = 0;
    if (!isCredit(tx.fromAccountId)) delta -= tx.amount;
    if (!isCredit(tx.toAccountId)) delta += tx.amount;
    return delta;
  }
  return 0;
}

/** Credit card dues delta from a single transaction (positive = more owed) */
export function cardDuesDelta(tx, accountMap = {}) {
  const isCredit = (id) => (id ? accountMap[id.toString()]?.type === 'credit' : false);
  if (tx.type === 'credit_expense') return tx.amount;
  if (tx.type === 'credit_payment') {
    let delta = 0;
    if (isCredit(tx.fromAccountId)) delta += tx.amount;
    if (isCredit(tx.toAccountId)) delta -= tx.amount;
    return delta;
  }
  if (tx.type === 'income' && isCredit(tx.accountId)) return -tx.amount;
  if (tx.type === 'expense' && isCredit(tx.accountId)) return tx.amount;
  if (tx.type === 'transfer') {
    let delta = 0;
    if (isCredit(tx.fromAccountId)) delta += tx.amount;
    if (isCredit(tx.toAccountId)) delta -= tx.amount;
    return delta;
  }
  return 0;
}

/** Balance delta for a specific account. For credit, this is delta in usedAmount */
export function accountDelta(tx, accountIdStr) {
  const id = accountIdStr;
  if (tx.type === 'income' && tx.accountId?.toString() === id) return tx.amount;
  if (tx.type === 'expense' && tx.accountId?.toString() === id) return -tx.amount;
  if (tx.type === 'credit_expense' && tx.accountId?.toString() === id) return tx.amount;
  if (tx.type === 'transfer') {
    if (tx.fromAccountId?.toString() === id) return -tx.amount;
    if (tx.toAccountId?.toString() === id) return tx.amount;
  }
  if (tx.type === 'credit_payment') {
    if (tx.fromAccountId?.toString() === id) return -tx.amount;
    if (tx.toAccountId?.toString() === id) return -tx.amount;
  }
  if (tx.type === 'balance_update' && tx.accountId?.toString() === id) return tx.amount;
  return 0;
}

/** Account whose running balance we show on the row (source account for transfers). */
export function primaryAccountIdForRow(tx) {
  if (tx.type === 'transfer' || tx.type === 'credit_payment') return tx.fromAccountId?.toString() || null;
  return tx.accountId?.toString() || null;
}

/** Mutates runners map (accountId string -> balance) by applying one transaction in chronological replay. */
export function applyTxToRunners(runners, tx) {
  if (tx.type === 'income') {
    const id = tx.accountId?.toString();
    if (id) runners[id] = (runners[id] ?? 0) + tx.amount;
  } else if (tx.type === 'expense') {
    const id = tx.accountId?.toString();
    if (id) runners[id] = (runners[id] ?? 0) - tx.amount;
  } else if (tx.type === 'transfer') {
    const f = tx.fromAccountId?.toString();
    const t = tx.toAccountId?.toString();
    if (f) runners[f] = (runners[f] ?? 0) - tx.amount;
    if (t) runners[t] = (runners[t] ?? 0) + tx.amount;
  } else if (tx.type === 'credit_expense') {
    const id = tx.accountId?.toString();
    if (id) runners[id] = (runners[id] ?? 0) + tx.amount;
  } else if (tx.type === 'credit_payment') {
    const f = tx.fromAccountId?.toString();
    const t = tx.toAccountId?.toString();
    if (f) runners[f] = (runners[f] ?? 0) - tx.amount;
    if (t) runners[t] = (runners[t] ?? 0) - tx.amount;
  } else if (tx.type === 'balance_update') {
    const id = tx.accountId?.toString();
    if (id != null && tx.balanceAfterTransaction != null && !Number.isNaN(Number(tx.balanceAfterTransaction))) {
      runners[id] = Number(tx.balanceAfterTransaction);
    }
  }
}
