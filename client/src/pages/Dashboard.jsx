import AnimatedMoney from '../components/AnimatedMoney.jsx';
import Insights from '../components/Insights.jsx';
import { useDashboardLayout, DashboardLayout } from '../components/DashboardLayout.jsx';
import { MonthPicker, Skeleton, EmptyState } from '../components/ReviewTools.jsx';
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
import { monthKey } from '../utils/format.js';
import EditTransactionModal from '../components/EditTransactionModal.jsx';
import BiometricOverlay from '../components/BiometricOverlay.jsx';
import { CalendarDays, ArrowUpRight, ChevronRight, Eye, EyeOff, Pencil, X } from 'lucide-react';
import { FlowChart, Metric, Spending } from '../components/OverviewCharts.jsx';
import { buildFlow } from '../utils/overview.js';
import AccountIcon from '../components/AccountIcon.jsx';
import HeaderActions from '../components/HeaderActions.jsx';
import TransactionRow, { TxRowIcon, getTxDisplay } from '../components/TransactionRow.jsx';

export default function Dashboard() {
  const navigate = useNavigate();
  const { openQuickAdd } = useQuickAdd();
  const {
    faceLock,
    credentialId,
    amountsHidden,
    lock,
    revealWithBiometric,
    revealWithTap,
    heroBalanceHidden,
    formatPrivacyMoney,
    formatHeroMoney,
  } = usePrivacy();

  const { user, updateBudget } = useAuth();
  const { layout, button, modal, notice } = useDashboardLayout(user.id);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const [showBio, setShowBio] = useState(false);
  const [visible, setVisible] = useState(6);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showSpentModal, setShowSpentModal] = useState(false);
  const [budgetError, setBudgetError] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const requestId = useRef(0);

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
    [setSearchParams],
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
    const id = ++requestId.current;
    try {
      const data = await api.transactions(month, accountFilter || undefined);
      if (id === requestId.current) setBundle(data);
    } catch (error) {
      if (id === requestId.current) setErr(error.message);
    }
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
    setBundle(null);
    setVisible(6);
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

  const deleteTx = useCallback(async (tx) => {
    if (!window.confirm('Delete this transaction? Balances will be recalculated.')) return;
    setErr('');
    try {
      await api.deleteTransaction(tx._id);
      window.dispatchEvent(new CustomEvent('spendly-data-changed'));
    } catch (e) {
      setErr(e.message);
    }
  }, []);

  const accountsById = useMemo(
    () => Object.fromEntries(accounts.map((a) => [String(a._id), a])),
    [accounts],
  );

  const liveCashAndBank = useMemo(
    () =>
      accounts.filter((a) => a.type !== 'credit').reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
    [accounts],
  );

  const liveCardDues = useMemo(
    () =>
      accounts
        .filter((a) => a.type === 'credit')
        .reduce((sum, a) => sum + (Number(a.billedAmount) || 0) + (Number(a.unbilledAmount) || 0), 0),
    [accounts],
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
  }, [
    filteredAccount,
    isCurrentMonth,
    isFutureMonth,
    bundle,
    month,
    liveNetWorth,
    liveCashAndBank,
    liveCardDues,
  ]);

  const txs = bundle?.transactions || [];
  const monthIncome = useMemo(
    () => txs.filter((t) => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [txs],
  );
  const spentTxs = useMemo(
    () => txs.filter((t) => t.type === 'expense' || t.type === 'credit_expense'),
    [txs],
  );
  const monthSpent = useMemo(
    () => spentTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [spentTxs],
  );

  const spentByCategory = useMemo(() => {
    const map = Object.create(null);
    for (const tx of spentTxs) {
      const cat = tx.category || 'Other';
      map[cat] = (map[cat] || 0) + (Number(tx.amount) || 0);
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [spentTxs]);

  const flow = useMemo(() => buildFlow(txs, month), [txs, month]);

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
        setErr('');
        try {
          if (!(await revealWithBiometric()))
            setErr('Verification was cancelled or failed. Your balance is still hidden.');
        } finally {
          setShowBio(false);
        }
      } else {
        await revealWithTap();
      }
    } else {
      lock();
    }
  };

  return (
    <div className="dashboard-page">
      {showBio && <BiometricOverlay />}

      <header className="top-bar">
        <div className="dash-heading">
          <h1 className="page-title">Overview</h1>
          <span>
            {greeting}
            {user.name ? ', ' + user.name.trim().split(/\s+/)[0] : ''}
          </span>
        </div>
        {button}
        <MonthPicker month={month} change={setMonth} />
        <HeaderActions />
      </header>
      {modal}
      {notice && <p role="status">{notice}</p>}
      {err && (
        <p className="error-text" role="alert">
          {err}
        </p>
      )}
      {accountFilter && (
        <button className="filter-clear" onClick={() => updateAccountFilter('')}>
          {filteredAccount?.name || 'Filtered account'} <X size={15} />
        </button>
      )}
      <div className="overview-summary" aria-busy={!bundle && !err}>
        <section className="balance-card">
          <div className="balance-card-label">
            {balanceCardInfo.label}
            <button
              aria-label={heroBalanceHidden ? 'Show balance' : 'Hide balance'}
              onClick={handleTogglePrivacy}
            >
              {heroBalanceHidden ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <div className="balance-card-amount" >
            <AnimatedMoney value={balanceCardInfo.amount} hero/>
          </div>
          {balanceCardInfo.showFormula && (
            <div className="balance-details">
              <span>
                Cash &amp; bank<b>{formatHeroMoney(balanceCardInfo.cashAndBank)}</b>
              </span>
              <span>
                Card dues<b>{formatHeroMoney(balanceCardInfo.cardDues)}</b>
              </span>
            </div>
          )}
        </section>
        <Metric
          income
          total={monthIncome}
          data={flow}
          count={txs.filter((t) => t.type === 'income').length}
        />
        <Metric
          total={monthSpent}
          data={flow}
          count={spentTxs.length}
          onClick={() => setShowSpentModal(true)}
        />
      </div>
      {!bundle && !err ? (
        <Skeleton label="Loading monthly overview" />
      ) : (
        <DashboardLayout
          layout={layout}
          widgets={{
            insights: bundle && !amountsHidden && (
              <Insights month={month} account={accountFilter} txs={txs} budget={budgetLimit} />
            ),
            flow: <FlowChart data={flow} month={month} empty={!monthIncome && !monthSpent} />,
            spending: (
              <Spending
                entries={spentByCategory}
                total={monthSpent}
                onDetails={() => setShowSpentModal(true)}
              >
                {!accountFilter && (
                  <button
                    disabled={amountsHidden}
                    className="budget"
                    onClick={() => {
                      setBudgetInput(budgetLimit ? String(budgetLimit) : '');
                      setBudgetError('');
                      setShowBudgetModal(true);
                    }}
                  >
                    <span>
                      Monthly budget {!amountsHidden && <Pencil size={12} />}
                      <b className={budgetRemaining < 0 && budgetLimit ? 'type-expense' : ''}>
                        {amountsHidden
                          ? 'Hidden'
                          : budgetLimit
                            ? formatPrivacyMoney(Math.abs(budgetRemaining)) +
                              (budgetRemaining < 0 ? ' over' : ' left')
                            : '+ Set budget'}
                      </b>
                    </span>
                    {budgetLimit > 0 && !amountsHidden && (
                      <>
                        <span className="budget-track">
                          <span
                            className={'budget-fill' + (budgetRemaining < 0 ? ' over' : '')}
                            style={{ width: Math.min(100, budgetPct) + '%' }}
                          />
                        </span>
                        <span className="budget-note">
                          {formatPrivacyMoney(monthSpent)} of {formatPrivacyMoney(budgetLimit)}
                          <b>{budgetPct}%</b>
                        </span>
                      </>
                    )}
                  </button>
                )}
              </Spending>
            ),
            activity: (
              <section className="card activity">
                <div className="panel-heading">
                  <h2>Recent activity</h2>
                  <div className="activity-actions">
                    <button
                      className="calendar-link"
                      aria-label="Open calendar"
                      title="Open calendar"
                      onClick={() =>
                        navigate(
                          '/calendar?month=' +
                            month +
                            (accountFilter ? '&accountId=' + encodeURIComponent(accountFilter) : ''),
                        )
                      }
                    >
                      <CalendarDays size={17} />
                    </button>
                    <button className="btn-link" onClick={() => navigate('/search')}>
                      Search all <ArrowUpRight size={15} />
                    </button>
                  </div>
                </div>
                {txs.length === 0 ? (
                  <EmptyState>
                    {bundle
                      ? 'No transactions for ' + monthTitle + '.'
                      : err
                        ? 'Activity unavailable.'
                        : 'Loading activity…'}

                    {bundle && (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => openQuickAdd({ mode: 'expense' })}
                      >
                        Record transaction
                      </button>
                    )}
                  </EmptyState>
                ) : (
                  <ul className="ledger-group-list">
                    {txs.slice(0, visible).map((tx) => (
                      <TransactionRow
                        key={tx._id}
                        tx={tx}
                        accountsById={accountsById}
                        onEdit={setEditTx}
                        onDelete={deleteTx}
                        showDate
                      />
                    ))}
                  </ul>
                )}
                {txs.length > visible && (
                  <button
                    className="btn btn-ghost btn-block btn-sm"
                    onClick={() => setVisible((v) => v + 12)}
                  >
                    Show more ({txs.length - visible})
                  </button>
                )}
              </section>
            ),
            wallets: (
              <aside className="overview-side">
                <section className="card wallets">
                  <div className="panel-heading">
                    <h2>My accounts</h2>
                    <button className="btn-link" onClick={() => navigate('/accounts')}>
                      Manage <ArrowUpRight size={15} />
                    </button>
                  </div>
                  {accounts.length === 0 && (
                    <button className="btn btn-ghost btn-block" onClick={() => navigate('/accounts')}>
                      Add an account
                    </button>
                  )}
                  {accounts.map((a) => {
                    const active = accountFilter === String(a._id);
                    const credit = a.type === 'credit';
                    return (
                      <button
                        key={a._id}
                        className="wallet-line"
                        aria-pressed={active}
                        onClick={() => updateAccountFilter(active ? '' : String(a._id))}
                      >
                        <AccountIcon type={a.type} />
                        <span>
                          {a.name}
                          <small>
                            {credit ? 'Credit card dues' : a.type === 'online' ? 'Bank' : a.type}
                          </small>
                        </span>
                        <b className={credit ? 'type-expense' : ''}>
                          {formatPrivacyMoney(
                            credit
                              ? (Number(a.billedAmount) || 0) + (Number(a.unbilledAmount) || 0)
                              : a.balance,
                          )}
                        </b>
                      </button>
                    );
                  })}
                </section>
                <button className="card receivable" onClick={() => navigate('/pending')}>
                  <span>
                    Pending repayments ({pendingCount})<small>Excluded from net worth</small>
                  </span>
                  <strong>{formatPrivacyMoney(pendingTotal)}</strong>
                  <ChevronRight size={17} />
                </button>
              </aside>
            ),
          }}
        />
      )}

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
          <div
            className="modal modal-tall"
            role="dialog"
            aria-label="Spending breakdown"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 style={{ margin: 0 }}>Spent in {monthTitle}</h2>
                <p className="modal-sub-note">
                  {spentTxs.length} {spentTxs.length === 1 ? 'entry' : 'entries'} · Total{' '}
                  <strong>{formatPrivacyMoney(monthSpent)}</strong>
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setShowSpentModal(false)}
              >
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
          <div
            className="modal"
            role="dialog"
            aria-label="Monthly budget"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 style={{ margin: 0 }}>Monthly Budget</h2>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setShowBudgetModal(false)}
              >
                ×
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  setSavingBudget(true);
                  await updateBudget(Number(budgetInput) || 0);
                  setShowBudgetModal(false);
                } catch (ex) {
                  setBudgetError(ex.message);
                } finally {
                  setSavingBudget(false);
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
              {budgetError && (
                <p role="alert" className="error-text">
                  {budgetError}
                </p>
              )}
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowBudgetModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingBudget}>
                  {savingBudget ? 'Saving…' : 'Save budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
