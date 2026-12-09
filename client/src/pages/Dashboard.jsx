import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { useQuickAdd } from '../context/QuickAddContext.jsx';
import {
  formatActivityDayLabel,
  formatMonthEndDay,
  formatMonthLong,
  toLocalDateKey,
} from '../utils/dates.js';
import { monthKey, shiftMonth } from '../utils/format.js';
import EditTransactionModal from '../components/EditTransactionModal.jsx';
import BiometricOverlay from '../components/BiometricOverlay.jsx';
import HeaderActions from '../components/HeaderActions.jsx';
import TransactionRow, { TxRowIcon, getTxDisplay } from '../components/TransactionRow.jsx';

function groupByLocalDay(txs) {
  const map = new Map();
  for (const tx of txs) {
    const key = toLocalDateKey(tx.date) || 'unknown';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(tx);
  }
  return Array.from(map.entries()).map(([dateKey, items]) => ({
    dateKey,
    label: dateKey === 'unknown' ? 'Other' : formatActivityDayLabel(dateKey),
    items,
  }));
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { openQuickAdd } = useQuickAdd();
  const {
    faceLock,
    credentialId,
    registerBiometric,
    lock,
    biometricReady,
    revealWithBiometric,
    revealWithTap,
    heroBalanceHidden,
    formatPrivacyMoney,
    formatHeroMoney,
  } = usePrivacy();

  const { user, updateBudget } = useAuth();
  const [showBio, setShowBio] = useState(false);
  const [faceErr, setFaceErr] = useState('');
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showSpentModal, setShowSpentModal] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const monthInputRef = useRef(null);

  const [searchParams, setSearchParams] = useSearchParams();
  const [month, setMonth] = useState(() => monthKey());
  const [accountFilter, setAccountFilter] = useState(() => searchParams.get('accountId') || '');

  const updateAccountFilter = useCallback(
    (val) => {
      setAccountFilter(val);
      setSearchParams((prev) => {
        const p = new URLSearchParams(prev);
        if (val) p.set('accountId', val);
        else p.delete('accountId');
        return p;
      });
    },
    [setSearchParams]
  );

  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [bundle, setBundle] = useState(null);
  const [editTx, setEditTx] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const urlAcc = searchParams.get('accountId') || '';
    setAccountFilter(urlAcc);
  }, [searchParams]);

  const loadMeta = useCallback(async () => {
    const [accs, cats, pends] = await Promise.all([
      api.accounts(),
      api.categories(),
      api.pending('pending').catch(() => []),
    ]);
    setAccounts(Array.isArray(accs) ? accs : []);
    setCategories(Array.isArray(cats) ? cats : []);
    if (Array.isArray(pends)) {
      const active = pends.filter((p) => p.status === 'pending');
      setPendingCount(active.length);
      setPendingTotal(active.reduce((sum, p) => sum + (Number(p.amount) || 0), 0));
    }
  }, []);

  const loadTx = useCallback(async () => {
    const data = await api.transactions(month, accountFilter || undefined);
    setBundle(data);
  }, [month, accountFilter]);

  const refresh = useCallback(() => {
    loadMeta().catch((e) => setErr(e.message));
    loadTx().catch((e) => setErr(e.message));
  }, [loadMeta, loadTx]);

  useEffect(() => {
    loadMeta().catch((e) => setErr(e.message));
  }, [loadMeta]);

  useEffect(() => {
    setErr('');
    loadTx().catch((e) => setErr(e.message));
  }, [loadTx]);

  useEffect(() => {
    const onRefresh = () => refresh();
    window.addEventListener('spendly-data-changed', onRefresh);
    window.addEventListener('spendly-sync-done', onRefresh);
    return () => {
      window.removeEventListener('spendly-data-changed', onRefresh);
      window.removeEventListener('spendly-sync-done', onRefresh);
    };
  }, [refresh]);

  const deleteTx = useCallback(
    async (tx) => {
      if (!window.confirm('Delete this transaction? Balances will be recalculated.')) return;
      setErr('');
      try {
        await api.deleteTransaction(tx._id);
        window.dispatchEvent(new CustomEvent('spendly-data-changed'));
        await refresh();
      } catch (e) {
        setErr(e.message);
      }
    },
    [refresh]
  );

  const accountsById = useMemo(
    () => Object.fromEntries(accounts.map((a) => [String(a._id), a])),
    [accounts]
  );

  const liveCashAndBank = useMemo(
    () =>
      accounts
        .filter((a) => a.type !== 'credit')
        .reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
    [accounts]
  );

  const liveCardDues = useMemo(
    () =>
      accounts
        .filter((a) => a.type === 'credit')
        .reduce((sum, a) => sum + (Number(a.billedAmount) || 0) + (Number(a.unbilledAmount) || 0), 0),
    [accounts]
  );

  const liveNetWorth = liveCashAndBank - liveCardDues;
  const currentMonth = monthKey();
  const isCurrentMonth = month === currentMonth;
  const isFutureMonth = month > currentMonth;
  const filteredAccount = accountFilter ? accountsById[String(accountFilter)] || null : null;

  const balanceCardInfo = useMemo(() => {
    if (filteredAccount) {
      const isCredit = filteredAccount.type === 'credit';
      const liveAccVal = isCredit
        ? (Number(filteredAccount.billedAmount) || 0) + (Number(filteredAccount.unbilledAmount) || 0)
        : Number(filteredAccount.balance) || 0;
      const hasHistorical = !isCurrentMonth && typeof bundle?.closingBalance === 'number';
      const val = hasHistorical ? bundle.closingBalance : liveAccVal;
      const label = hasHistorical
        ? `${filteredAccount.name} · ${formatMonthEndDay(month)}`
        : isCredit
          ? `${filteredAccount.name} dues today`
          : `${filteredAccount.name} balance today`;
      return {
        label,
        amount: val,
        isCreditAccount: isCredit,
        showFormula: false,
      };
    }

    const hasHistoricalBreakdown =
      !isCurrentMonth &&
      typeof bundle?.closingBalance === 'number' &&
      typeof bundle?.closingCashAndBank === 'number' &&
      typeof bundle?.closingCardDues === 'number';

    if (hasHistoricalBreakdown) {
      return {
        label: isFutureMonth
          ? `Projected net worth · ${formatMonthEndDay(month)}`
          : `Closing net worth · ${formatMonthEndDay(month)}`,
        amount: bundle.closingBalance,
        cashAndBank: bundle.closingCashAndBank,
        cardDues: bundle.closingCardDues,
        showFormula: true,
      };
    }

    return {
      label: 'Net worth today',
      amount: liveNetWorth,
      cashAndBank: liveCashAndBank,
      cardDues: liveCardDues,
      showFormula: true,
    };
  }, [filteredAccount, isCurrentMonth, isFutureMonth, bundle, month, liveNetWorth, liveCashAndBank, liveCardDues]);

  const txs = bundle?.transactions || [];
  const monthIncome = useMemo(
    () => txs.filter((t) => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [txs]
  );
  const spentTxs = useMemo(
    () => txs.filter((t) => t.type === 'expense' || t.type === 'credit_expense'),
    [txs]
  );
  const monthSpent = useMemo(
    () => spentTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [spentTxs]
  );

  const spentByCategory = useMemo(() => {
    const map = {};
    for (const tx of spentTxs) {
      const cat = tx.category || 'Other';
      map[cat] = (map[cat] || 0) + (Number(tx.amount) || 0);
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [spentTxs]);

  const groupedTxs = useMemo(() => groupByLocalDay(txs), [txs]);

  const budgetLimit = Number(user?.monthlyBudget || 0);
  const budgetPct = budgetLimit > 0 ? Math.round((monthSpent / budgetLimit) * 100) : 0;
  const budgetRemaining = budgetLimit - monthSpent;

  const monthTitle = formatMonthLong(new Date(`${month}-01T12:00:00`));

  const editTxNormalized = editTx
    ? {
        ...editTx,
        accountId: editTx.accountId ? String(editTx.accountId) : '',
        fromAccountId: editTx.fromAccountId ? String(editTx.fromAccountId) : '',
        toAccountId: editTx.toAccountId ? String(editTx.toAccountId) : '',
      }
    : null;

  const handleTogglePrivacy = async () => {
    if (heroBalanceHidden) {
      if (faceLock && credentialId) {
        setShowBio(true);
      } else {
        await revealWithTap();
      }
    } else {
      lock();
    }
  };

  const liquidAccounts = useMemo(() => accounts.filter((a) => a.type !== 'credit'), [accounts]);
  const creditAccounts = useMemo(() => accounts.filter((a) => a.type === 'credit'), [accounts]);

  return (
    <div className="dashboard-page">
      {showBio && (
        <BiometricOverlay
          onComplete={() => {
            setShowBio(false);
            revealWithBiometric().catch(() => {});
          }}
        />
      )}

      {/* 1. TOP BAR: Month picker + Search & Profile */}
      <header className="top-bar">
        <div className="month-picker" aria-label="Selected month">
          <button
            type="button"
            className="month-arrow-btn"
            aria-label="Previous month"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
          >
            ‹
          </button>

          <label
            className="month-label-trigger"
            title="Pick month"
            onClick={() => {
              try {
                monthInputRef.current?.showPicker?.();
              } catch {
                /* ignore */
              }
            }}
          >
            <span className="month-title-text">{monthTitle}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
            <input
              ref={monthInputRef}
              type="month"
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value);
              }}
              aria-label="Choose month"
            />
          </label>

          <button
            type="button"
            className="month-arrow-btn"
            aria-label="Next month"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
          >
            ›
          </button>
        </div>

        <HeaderActions />
      </header>

      <div className="dashboard-grid">
        {/* LEFT COLUMN ON DESKTOP / TOP SECTIONS ON MOBILE */}
        <div className="dashboard-summary-col">
          {/* 2. MAIN BALANCE CARD */}
          <section className="balance-card">
            <div className="balance-card-top">
              <div className="balance-label-group">
                <span className="balance-card-label">{balanceCardInfo.label}</span>
                {filteredAccount && (
                  <button
                    type="button"
                    className="filter-clear-chip"
                    onClick={() => updateAccountFilter('')}
                    title="Show all accounts"
                  >
                    All accounts ×
                  </button>
                )}
              </div>

              <button
                type="button"
                className="balance-eye-btn"
                aria-label={heroBalanceHidden ? 'Show balance' : 'Hide balance'}
                title={heroBalanceHidden ? 'Show balance' : 'Hide balance'}
                onClick={handleTogglePrivacy}
              >
                {heroBalanceHidden ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            <div className="balance-card-amount">
              {formatHeroMoney(balanceCardInfo.amount)}
            </div>

            {balanceCardInfo.showFormula && (
              <p className="balance-formula-line">
                Cash &amp; bank {formatHeroMoney(balanceCardInfo.cashAndBank)} − Card dues{' '}
                {formatHeroMoney(balanceCardInfo.cardDues)}
              </p>
            )}

            <p className="balance-pending-line">
              <button type="button" className="balance-pending-link" onClick={() => navigate('/pending')}>
                Pending repayments: {formatPrivacyMoney(pendingTotal)}
                {pendingCount > 0 ? ` (${pendingCount})` : ''} · not included
              </button>
            </p>

            {(!faceLock || !credentialId) && biometricReady && (
              <button
                type="button"
                className="balance-biometric-btn"
                onClick={async () => {
                  setFaceErr('');
                  try {
                    await registerBiometric();
                  } catch (e) {
                    setFaceErr(e.message || 'Could not enable Biometric Lock');
                  }
                }}
              >
                Enable biometric privacy lock
              </button>
            )}
            {faceErr && <p className="error-text compact">{faceErr}</p>}
          </section>

          {/* 3. MONTHLY SUMMARY */}
          <section className="monthly-summary-card">
            <div className="monthly-summary-row">
              <div className="summary-metric">
                <span className="summary-metric-label">Income</span>
                <strong className="summary-metric-val type-income">
                  {formatPrivacyMoney(monthIncome)}
                </strong>
              </div>

              <span className="summary-dot" aria-hidden="true">·</span>

              <button
                type="button"
                className="summary-metric summary-metric-btn"
                onClick={() => setShowSpentModal(true)}
                title="View entries behind Spent"
              >
                <span className="summary-metric-label">
                  Spent <span aria-hidden="true">›</span>
                </span>
                <strong className="summary-metric-val type-expense">
                  {formatPrivacyMoney(monthSpent)}
                </strong>
              </button>
            </div>

            {!accountFilter && budgetLimit > 0 && (
              <div
                className="summary-budget-block"
                role="button"
                tabIndex={0}
                onClick={() => {
                  setBudgetInput(String(budgetLimit));
                  setShowBudgetModal(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setBudgetInput(String(budgetLimit));
                    setShowBudgetModal(true);
                  }
                }}
              >
                <div className="summary-budget-meta">
                  <span>
                    Budget: {formatPrivacyMoney(monthSpent)} of {formatPrivacyMoney(budgetLimit)}
                  </span>
                  <span className={budgetRemaining < 0 ? 'type-expense' : 'summary-budget-left'}>
                    {budgetRemaining >= 0
                      ? `${formatPrivacyMoney(budgetRemaining)} left`
                      : `${formatPrivacyMoney(Math.abs(budgetRemaining))} over`}
                  </span>
                </div>
                <div className="budget-track">
                  <div
                    className={`budget-fill ${budgetRemaining < 0 ? 'over' : ''}`}
                    style={{ width: `${Math.min(100, budgetPct)}%` }}
                  />
                </div>
              </div>
            )}

            {!accountFilter && budgetLimit <= 0 && (
              <button
                type="button"
                className="summary-set-budget-link"
                onClick={() => {
                  setBudgetInput('');
                  setShowBudgetModal(true);
                }}
              >
                + Set monthly budget
              </button>
            )}
          </section>

          {/* DESKTOP ACCOUNT SUMMARY (beside ledger on >= 900px) */}
          <section className="desktop-accounts-panel card">
            <div className="panel-head-row">
              <h2>Account summary</h2>
              <button type="button" className="btn-link" onClick={() => navigate('/accounts')}>
                Manage
              </button>
            </div>

            <div className="desktop-acc-group">
              <span className="desktop-acc-group-title">Money you have</span>
              {liquidAccounts.map((a) => {
                const active = String(accountFilter) === String(a._id);
                return (
                  <button
                    key={a._id}
                    type="button"
                    className={`desktop-acc-row ${active ? 'active' : ''}`}
                    onClick={() => updateAccountFilter(active ? '' : String(a._id))}
                  >
                    <span>{a.name}</span>
                    <strong>{formatPrivacyMoney(a.balance)}</strong>
                  </button>
                );
              })}
            </div>

            {creditAccounts.length > 0 && (
              <div className="desktop-acc-group">
                <span className="desktop-acc-group-title">Credit cards</span>
                {creditAccounts.map((a) => {
                  const used = (Number(a.billedAmount) || 0) + (Number(a.unbilledAmount) || 0);
                  const active = String(accountFilter) === String(a._id);
                  return (
                    <button
                      key={a._id}
                      type="button"
                      className={`desktop-acc-row ${active ? 'active' : ''}`}
                      onClick={() => updateAccountFilter(active ? '' : String(a._id))}
                    >
                      <span>{a.name}</span>
                      <strong className="type-expense">{formatPrivacyMoney(used)}</strong>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* 4. RECENT ACTIVITY (Scrollable Ledger) */}
        <section className="dashboard-ledger-col" aria-label="Recent activity">
          <div className="ledger-section-head">
            <div className="ledger-head-left">
              <h2>Recent activity</h2>
              {txs.length > 0 && <span className="count-badge">{txs.length}</span>}
            </div>
            <button type="button" className="btn-link" onClick={() => navigate('/search')}>
              Search all
            </button>
          </div>

          {err && <p className="error-text">{err}</p>}

          {txs.length === 0 ? (
            <div className="empty-ledger-card">
              <p>No activity recorded for {monthTitle}.</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openQuickAdd({ mode: 'expense' })}
              >
                + Record transaction
              </button>
            </div>
          ) : (
            <div className="ledger-groups">
              {groupedTxs.map((group) => (
                <div key={group.dateKey} className="ledger-group">
                  <div className="ledger-group-title">{group.label}</div>
                  <ul className="ledger-group-list">
                    {group.items.map((tx) => (
                      <TransactionRow
                        key={tx._id}
                        tx={tx}
                        accountsById={accountsById}
                        onEdit={setEditTx}
                        onDelete={deleteTx}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* EDIT TRANSACTION MODAL */}
      {editTxNormalized && (
        <EditTransactionModal
          key={editTxNormalized._id}
          tx={editTxNormalized}
          accounts={accounts}
          categories={categories}
          onClose={() => setEditTx(null)}
          onSaved={refresh}
        />
      )}

      {/* SPENT BREAKDOWN DRAWER / MODAL */}
      {showSpentModal && (
        <div className="modal-backdrop" role="presentation" onClick={() => setShowSpentModal(false)}>
          <div className="modal modal-tall" role="dialog" aria-label="Spending breakdown" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ margin: 0 }}>Spent in {monthTitle}</h2>
                <p className="modal-sub-note">
                  {spentTxs.length} {spentTxs.length === 1 ? 'entry' : 'entries'} · Total{' '}
                  <strong>{formatPrivacyMoney(monthSpent)}</strong>
                </p>
              </div>
              <button type="button" className="btn-close" aria-label="Close" onClick={() => setShowSpentModal(false)}>
                ×
              </button>
            </div>

            {spentByCategory.length > 0 && (
              <div className="spent-cat-pills">
                {spentByCategory.map(([cat, amt]) => (
                  <div key={cat} className="spent-cat-pill">
                    <span>{cat}</span>
                    <strong>{formatPrivacyMoney(amt)}</strong>
                  </div>
                ))}
              </div>
            )}

            <div className="spent-entries-scroll">
              {spentTxs.length === 0 ? (
                <p className="empty">No expenses in this period.</p>
              ) : (
                <ul className="spent-entries-list">
                  {spentTxs.map((tx) => {
                    const disp = getTxDisplay(tx, accountsById);
                    return (
                      <li key={tx._id}>
                        <button
                          type="button"
                          className="spent-entry-row"
                          onClick={() => {
                            setShowSpentModal(false);
                            setEditTx(tx);
                          }}
                        >
                          <TxRowIcon category={tx.category} type={tx.type} />
                          <div className="ledger-row-mid">
                            <span className="ledger-row-title">{disp.title}</span>
                            <span className="ledger-row-sub">
                              {disp.subtitle} · {formatActivityDayLabel(toLocalDateKey(tx.date))}
                            </span>
                          </div>
                          <span className="ledger-row-amt expense">
                            {formatPrivacyMoney(disp.absAmount, { prefix: '−', abs: true })}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BUDGET EDIT MODAL */}
      {showBudgetModal && (
        <div className="modal-backdrop" role="presentation" onClick={() => setShowBudgetModal(false)}>
          <div className="modal" role="dialog" aria-label="Monthly budget" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ margin: 0 }}>Monthly Budget</h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={() => setShowBudgetModal(false)}>
                ×
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await updateBudget(Number(budgetInput) || 0);
                  setShowBudgetModal(false);
                } catch (ex) {
                  setErr(ex.message);
                }
              }}
            >
              <div className="field" style={{ marginTop: 14 }}>
                <label className="label" htmlFor="budget-limit-input">
                  Monthly spending limit (₹)
                </label>
                <input
                  id="budget-limit-input"
                  autoFocus
                  type="number"
                  min="0"
                  step="100"
                  className="input"
                  placeholder="e.g. 30000"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowBudgetModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
