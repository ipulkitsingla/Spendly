import { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, CalendarCheck2, Plus } from 'lucide-react';
import { api } from '../api.js';
import { monthKey, shiftMonth } from '../utils/format.js';
import { formatMediumDate } from '../utils/dates.js';
import { axisAmount } from '../utils/overview.js';
import { calendarDays } from '../utils/review.js';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { useQuickAdd } from '../context/QuickAddContext.jsx';
import HeaderActions from '../components/HeaderActions.jsx';
import TransactionRow from '../components/TransactionRow.jsx';
import EditTransactionModal from '../components/EditTransactionModal.jsx';
import { MonthPicker, ExportButton, EmptyState, Skeleton } from '../components/ReviewTools.jsx';

export default function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const now = new Date();
  const month = /^\d{4}-(0[1-9]|1[012])$/.test(params.get('month'))
    ? params.get('month')
    : monthKey(now);
  const current = month === monthKey(now);
  const account = params.get('accountId') || '';
  const [day, setDay] = useState(null);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(null);
  const { amountsHidden, formatPrivacyMoney: money } = usePrivacy();
  const { openQuickAdd } = useQuickAdd();
  const touch = useRef(null);
  const query = month + '/' + account;
  const id = useRef(0);
  const refresh = useCallback(async () => {
    const token = ++id.current;
    setErr('');
    try {
      const [bundle, accounts, categories] = await Promise.all([
        api.transactions(month, account || undefined),
        api.accounts(),
        api.categories(),
      ]);
      if (token === id.current) setData({ query, txs: bundle.transactions, accounts, categories });
    } catch (e) {
      if (token === id.current) setErr(e.message);
    }
  }, [month, account, query]);
  useEffect(() => {
    refresh();
    window.addEventListener('spendly-data-changed', refresh);
    window.addEventListener('spendly-sync-done', refresh);
    return () => {
      ++id.current;
      window.removeEventListener('spendly-data-changed', refresh);
      window.removeEventListener('spendly-sync-done', refresh);
    };
  }, [refresh]);
  useEffect(() => setDay(null), [query]);
  const change = (next, filter = account) =>
    setParams({ month: next, ...(filter ? { accountId: filter } : {}) });
  const txs = data?.query === query ? data.txs : null;
  const days = useMemo(() => calendarDays(txs || [], month), [txs, month]);
  const peak = Math.max(...days.map((d) => d.expense));
  const offset = (new Date(month + '-01T12:00:00').getDay() + 6) % 7;
  const selected =
    days[(day || (current ? now.getDate() : days.find((d) => d.entries.length)?.day || 1)) - 1] ||
    days[0];
  const date = month + '-' + String(selected.day).padStart(2, '0');
  const accounts = Object.fromEntries((data?.accounts || []).map((a) => [a._id, a]));
  const remove = async (tx) => {
    if (!window.confirm('Delete this transaction? Balances will be recalculated.')) return;
    try {
      await api.deleteTransaction(tx._id);
      window.dispatchEvent(new CustomEvent('spendly-data-changed'));
    } catch (e) {
      setErr(e.message);
    }
  };
  const add = (
    <button
      className="btn btn-ghost btn-sm"
      onClick={() => openQuickAdd({ mode: 'expense', date, accountId: account })}
    >
      <Plus size={15} />
      Add for this day
    </button>
  );
  return (
    <div className="page-container calendar-page">
      <header className="top-bar">
        <h1 className="page-title">Calendar</h1>
        <MonthPicker month={month} change={change} />
        <HeaderActions />
      </header>
      <div className="calendar-toolbar">
        <select
          aria-label="Filter by account"
          className="input"
          value={account}
          onChange={(e) => change(month, e.target.value)}
        >
          <option value="">All accounts</option>
          {data?.accounts.map((a) => (
            <option key={a._id} value={a._id}>
              {a.name}
            </option>
          ))}
        </select>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => {
            change(monthKey());
            setDay(now.getDate());
          }}
        >
          <CalendarCheck2 size={16} />
          Today
        </button>
        <ExportButton txs={txs || []} accounts={accounts} scope={month} />
      </div>
      {err && (
        <p role="alert" className="error-text">
          {err}{' '}
          <button className="btn-link" onClick={refresh}>
            Retry
          </button>
        </p>
      )}
      {!txs ? (
        !err && <Skeleton />
      ) : (
        <div className="calendar-columns">
          <section
            className="card month-map"
            onTouchStart={(e) => {
              touch.current = e.touches.length === 1 ? e.touches[0] : null;
            }}
            onTouchEnd={(e) => {
              const first = touch.current;
              touch.current = null;
              if (!first || e.touches.length) return;
              const dx = e.changedTouches[0].clientX - first.clientX,
                dy = e.changedTouches[0].clientY - first.clientY;
              if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2)
                change(shiftMonth(month, dx < 0 ? 1 : -1));
            }}
          >
            <div className="panel-heading">
              <h2>Daily spending</h2>
              {!amountsHidden && (
                <div className="heat-key">
                  Less{' '}
                  {[0, 1, 2, 3, 4].map((i) => (
                    <i key={i} data-tone={i} />
                  ))}{' '}
                  More
                </div>
              )}
            </div>
            <div className="day-grid">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <span key={d}>{d}</span>
              ))}
              {days.map((d) => {
                const active = selected.day === d.day;
                const tone = !amountsHidden && d.expense > 0 ? Math.ceil((4 * d.expense) / peak) : 0;
                return (
                  <button
                    key={d.day}
                    style={d.day === 1 ? { gridColumnStart: offset + 1 } : undefined}
                    aria-label={
                      d.day + ' · ' + d.entries.length + ' transactions · ' + money(d.expense) + ' spent'
                    }
                    data-tone={tone}
                    aria-pressed={active}
                    onClick={() => setDay(d.day)}
                  >
                    <b>{d.day}</b>
                    {d.entries.length > 0 && <i />}
                    {tone > 0 && <small>{axisAmount(d.expense)}</small>}
                  </button>
                );
              })}
            </div>
            <footer>
              <span>
                <i /> Activity recorded
              </span>
              <span>{txs.length} transactions this month</span>
            </footer>
          </section>
          <section className="card daily-list">
            <div className="panel-heading">
              <h2>{formatMediumDate(new Date(date + 'T12:00:00'))}</h2>
              {selected.entries.length > 0 && add}
            </div>
            <div className="day-totals">
              <div>
                <span>
                  <ArrowDownLeft size={16} />
                  Income
                </span>
                <strong>{money(selected.income)}</strong>
              </div>
              <div>
                <span>
                  <ArrowUpRight size={16} />
                  Expenses
                </span>
                <strong>{money(selected.expense)}</strong>
              </div>
            </div>
            {selected.entries.length ? (
              <ul className="ledger-group-list">
                {selected.entries.map((tx) => (
                  <TransactionRow
                    key={tx._id}
                    tx={tx}
                    accountsById={accounts}
                    onEdit={setEdit}
                    onDelete={remove}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState action={add}>No transactions on this day.</EmptyState>
            )}
          </section>
        </div>
      )}
      {edit && (
        <EditTransactionModal
          tx={edit}
          accounts={data.accounts}
          categories={data.categories}
          onClose={() => setEdit(null)}
          onSaved={() => {}}
        />
      )}
    </div>
  );
}
