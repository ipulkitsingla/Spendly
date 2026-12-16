import { Link, useLocation } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { ExportButton, EmptyState, Skeleton } from '../components/ReviewTools.jsx';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { formatActivityDayLabel, toLocalDateKey } from '../utils/dates.js';
import EditTransactionModal from '../components/EditTransactionModal.jsx';
import HeaderActions from '../components/HeaderActions.jsx';
import TransactionRow from '../components/TransactionRow.jsx';

function groupTxsByLocalDate(txs) {
  const map = new Map();
  for (const tx of txs) {
    const key = toLocalDateKey(tx.date) || 'unknown';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(tx);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateKey, items]) => ({
      dateKey,
      label: dateKey === 'unknown' ? 'Other' : formatActivityDayLabel(dateKey),
      items,
    }));
}

export default function SearchPage() {
  const location = useLocation();
  useEffect(() => {
    if (location.state?.focusSearch) document.getElementById('search-q-input')?.focus();
  }, [location]);
  const [q, setQ] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [accountId, setAccountId] = useState('');

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [results, setResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [editTx, setEditTx] = useState(null);

  const loadMeta = useCallback(async () => {
    try {
      const [accs, cats] = await Promise.all([api.accounts(), api.categories()]);
      setAccounts(Array.isArray(accs) ? accs : []);
      setCategories(Array.isArray(cats) ? cats : []);
    } catch (e) {
      setErr(e.message);
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const accountsById = useMemo(
    () => Object.fromEntries(accounts.map((a) => [String(a._id), a])),
    [accounts],
  );

  const lastSearch = useRef(0);
  const performSearch = useCallback(
    async (e) => {
      if (e) e.preventDefault();
      const requestId = ++lastSearch.current;
      setErr('');
      setLoading(true);
      setHasSearched(true);
      try {
        const txs = await api.searchTransactions({
          q,
          start: start && new Date(start + 'T00:00:00').toISOString(),
          end: end && new Date(end + 'T23:59:59.999').toISOString(),
          min,
          max,
          accountId,
        });
        if (requestId !== lastSearch.current) return;
        setResults(Array.isArray(txs) ? txs : []);
      } catch (ex) {
        if (requestId !== lastSearch.current) return;
        setErr(ex.message);
        setResults([]);
      } finally {
        if (requestId === lastSearch.current) setLoading(false);
      }
    },
    [q, start, end, min, max, accountId],
  );

  // Open with recent history. Subsequent searches run on submit.
  const initialSearch = useRef(performSearch);
  useEffect(() => {
    initialSearch.current();
  }, []);

  useEffect(() => {
    const h = () => {
      if (hasSearched) performSearch();
    };
    window.addEventListener('spendly-data-changed', h);
    return () => window.removeEventListener('spendly-data-changed', h);
  }, [hasSearched, performSearch]);

  const deleteTx = useCallback(
    async (tx) => {
      if (!window.confirm('Delete this transaction? Balances will be recalculated.')) return;
      setErr('');
      try {
        await api.deleteTransaction(tx._id);
        window.dispatchEvent(new CustomEvent('spendly-data-changed'));
        await performSearch();
      } catch (e) {
        setErr(e.message);
      }
    },
    [performSearch],
  );

  const editTxNormalized = editTx
    ? {
        ...editTx,
        accountId: editTx.accountId ? String(editTx.accountId) : '',
        fromAccountId: editTx.fromAccountId ? String(editTx.fromAccountId) : '',
        toAccountId: editTx.toAccountId ? String(editTx.toAccountId) : '',
      }
    : null;

  const txGroups = useMemo(() => {
    if (!results.length) return [];
    return groupTxsByLocalDate(results);
  }, [results]);

  return (
    <div className="page-container">
      <header className="top-bar">
        <h1 className="page-title">Transactions</h1>
        <HeaderActions />
      </header>

      <div className="card search-filter-card">
        <form onSubmit={performSearch}>
          <div className="field">
            <label className="label" htmlFor="search-q-input">
              Search transactions
            </label>
            <input
              id="search-q-input"
              type="text"
              className="input"
              placeholder="Search note or category…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoComplete="off"
            />
          </div>

          {showAdvanced && (
            <div className="search-advanced-grid">
              <div className="two-col-fields">
                <div className="field">
                  <label className="label">Start date</label>
                  <input
                    type="date"
                    className="input"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label">End date</label>
                  <input
                    type="date"
                    className="input"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </div>
              </div>

              <div className="two-col-fields">
                <div className="field">
                  <label className="label">Min amount (₹)</label>
                  <input
                    type="number"
                    className="input"
                    placeholder="0"
                    value={min}
                    onChange={(e) => setMin(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label">Max amount (₹)</label>
                  <input
                    type="number"
                    className="input"
                    placeholder="10000"
                    value={max}
                    onChange={(e) => setMax(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label className="label">Account</label>
                <select
                  className="input"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                >
                  <option value="">All accounts</option>
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="search-actions-row">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowAdvanced((v) => !v)}
            >
              <SlidersHorizontal size={16} />
              {showAdvanced ? 'Hide filters' : 'Filters'}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
              <Search size={16} />
              {loading ? 'Searching…' : 'Search'}
            </button>
          </div>
        </form>
        {err && (
          <p className="error-text" style={{ marginTop: 10 }}>
            {err}
          </p>
        )}
      </div>

      <div className="results-toolbar">
        <span>
          {loading
            ? 'Searching…'
            : results.length === 100
              ? 'Latest 100 matches'
              : results.length + ' ' + (results.length === 1 ? 'result' : 'results')}
        </span>
        <Link to="/calendar" className="btn btn-ghost btn-sm">
          <CalendarDays size={16} />
          Calendar
        </Link>
        <ExportButton txs={loading ? [] : results} accounts={accountsById} scope="search" />
      </div>
      <div className="ledger-groups">
        {loading && <Skeleton />}
        {results.length === 0 && !loading && !err && (
          <EmptyState>
            {hasSearched
              ? 'No transactions matched. Try a different keyword or a wider date range.'
              : 'Search your transaction history.'}
          </EmptyState>
        )}
        {!loading &&
          txGroups.map((group) => (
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

      {editTxNormalized && (
        <EditTransactionModal
          key={editTxNormalized._id}
          tx={editTxNormalized}
          accounts={accounts}
          categories={categories}
          onClose={() => setEditTx(null)}
          onSaved={performSearch}
        />
      )}
    </div>
  );
}
