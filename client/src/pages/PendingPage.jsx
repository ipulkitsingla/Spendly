import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { useQuickAdd } from '../context/QuickAddContext.jsx';
import { formatDay } from '../utils/format.js';
import EditPendingModal from '../components/EditPendingModal.jsx';
import HeaderActions from '../components/HeaderActions.jsx';

function groupPendingByPerson(items) {
  const map = new Map();
  for (const item of items) {
    const rawName = String(item.personName || 'Unknown').trim();
    const key = rawName.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        key,
        personName: rawName,
        totalAmount: 0,
        entries: [],
        latestDate: item.date,
      });
    }
    const group = map.get(key);
    group.totalAmount += Number(item.amount) || 0;
    group.entries.push(item);
    if (new Date(item.date) > new Date(group.latestDate)) {
      group.latestDate = item.date;
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalAmount - a.totalAmount);
}

export default function PendingPage() {
  const { formatPrivacyMoney } = usePrivacy();
  const { openQuickAdd, showToast } = useQuickAdd();

  const [items, setItems] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [expandedKeys, setExpandedKeys] = useState(() => new Set());
  const [err, setErr] = useState('');

  // Person-level repayment modal state
  const [repayingGroup, setRepayingGroup] = useState(null);
  const [repayMode, setRepayMode] = useState('full'); // 'full' | 'partial'
  const [accountId, setAccountId] = useState('');
  const [repayAmount, setRepayAmount] = useState('');
  const [repayErr, setRepayErr] = useState('');
  const [repayBusy, setRepayBusy] = useState(false);

  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const [p, a, cats] = await Promise.all([api.pending(), api.accounts(), api.categories()]);
    const accList = Array.isArray(a) ? a : [];
    const depositAccounts = accList.filter((acc) => acc.type !== 'credit');
    setItems(Array.isArray(p) ? p : []);
    setAccounts(depositAccounts.length ? depositAccounts : accList);
    setCategories(Array.isArray(cats) ? cats : []);

    setAccountId((prev) => {
      const list = depositAccounts.length ? depositAccounts : accList;
      return prev && list.some((x) => String(x._id) === String(prev)) ? prev : list[0]?._id || '';
    });
  }, []);

  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, [load]);

  useEffect(() => {
    const h = () => load().catch((e) => setErr(e.message));
    window.addEventListener('spendly-data-changed', h);
    window.addEventListener('spendly-sync-done', h);
    return () => {
      window.removeEventListener('spendly-data-changed', h);
      window.removeEventListener('spendly-sync-done', h);
    };
  }, [load]);

  const pending = useMemo(() => items.filter((i) => i.status === 'pending'), [items]);
  const settled = useMemo(() => items.filter((i) => i.status === 'settled'), [items]);

  const personGroups = useMemo(() => groupPendingByPerson(pending), [pending]);

  const totalPendingAmount = useMemo(
    () => pending.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [pending],
  );

  const editingItem = useMemo(
    () => pending.find((p) => String(p._id) === String(editing)) || null,
    [pending, editing],
  );

  const toggleExpand = (key) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openRepay = (group) => {
    setRepayingGroup(group);
    setRepayMode('full');
    setRepayAmount(String(group.totalAmount));
    setAccountId(accounts[0]?._id || '');
    setRepayErr('');
  };

  const closeRepay = () => {
    if (repayBusy) return;
    setRepayingGroup(null);
    setRepayAmount('');
    setRepayErr('');
  };

  const doRepay = async (e) => {
    e.preventDefault();
    if (!repayingGroup || !accountId) return;

    const total = repayingGroup.totalAmount;
    const parsed = repayMode === 'full' ? total : Number(repayAmount);

    if (Number.isNaN(parsed) || parsed <= 0) {
      setRepayErr('Enter a valid amount greater than 0.');
      return;
    }
    if (parsed > total + 1e-6) {
      setRepayErr(`Cannot exceed ${formatPrivacyMoney(total)}.`);
      return;
    }

    setRepayErr('');
    setRepayBusy(true);
    try {
      await api.settlePersonPending({
        personName: repayingGroup.personName,
        accountId,
        mode: repayMode,
        amount: parsed,
      });
      const acc = accounts.find((a) => String(a._id) === String(accountId));
      const person = repayingGroup.personName;
      setRepayingGroup(null);
      window.dispatchEvent(new CustomEvent('spendly-data-changed'));
      showToast(`Recorded repayment from ${person} to ${acc?.name || 'account'}`);
      await load();
    } catch (ex) {
      setRepayErr(ex.message || 'Failed to record repayment');
    } finally {
      setRepayBusy(false);
    }
  };

  const partialParsed = Number(repayAmount) || 0;
  const remainingAfterPartial = repayingGroup
    ? Math.max(0, repayingGroup.totalAmount - partialParsed)
    : 0;

  return (
    <div className="page-container">
      <header className="top-bar">
        <h1 className="page-title">Pending</h1>
        <HeaderActions />
      </header>

      <section className="balance-card balance-card--compact">
        <span className="balance-card-label">Pending repayments</span>
        <div className="balance-card-amount">{formatPrivacyMoney(totalPendingAmount)}</div>
        <p className="balance-formula-line">
          {personGroups.length} {personGroups.length === 1 ? 'person' : 'people'} · Not included in net
          worth
        </p>
      </section>

      {err && <p className="error-text">{err}</p>}

      <section className="pending-section">
        <div className="section-head-row">
          <h2>Owed to you</h2>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => openQuickAdd({ mode: 'pending', defaultCategory: 'Debt' })}
          >
            + Add debt
          </button>
        </div>

        {personGroups.length === 0 ? (
          <div className="empty-ledger-card">
            <p>No active pending debts.</p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openQuickAdd({ mode: 'pending', defaultCategory: 'Debt' })}
            >
              + Add debt
            </button>
          </div>
        ) : (
          <div className="pending-groups-list">
            {personGroups.map((group) => {
              const isOpen = expandedKeys.has(group.key);
              return (
                <div key={group.key} className={`card person-debt-card ${isOpen ? 'expanded' : ''}`}>
                  <button
                    type="button"
                    className="person-debt-header"
                    aria-expanded={isOpen}
                    onClick={() => toggleExpand(group.key)}
                  >
                    <div className="person-avatar">{group.personName.charAt(0).toUpperCase()}</div>
                    <div className="person-debt-summary">
                      <span className="person-debt-title">
                        {group.personName} owes you{' '}
                        <strong className="person-debt-total">
                          {formatPrivacyMoney(group.totalAmount)}
                        </strong>
                      </span>
                      <span className="person-debt-meta">
                        {group.entries.length} {group.entries.length === 1 ? 'entry' : 'entries'} ·
                        Latest {formatDay(group.latestDate)}
                      </span>
                    </div>
                    <span className={`expand-chevron ${isOpen ? 'open' : ''}`} aria-hidden="true">
                      ▾
                    </span>
                  </button>

                  {isOpen && (
                    <div className="person-debt-details">
                      <ul className="person-entries-list">
                        {group.entries.map((entry) => (
                          <li key={entry._id} className="person-entry-row">
                            <div className="person-entry-info">
                              <span className="person-entry-note">
                                {entry.note?.trim() || entry.category || 'Debt'}
                              </span>
                              <span className="person-entry-date">
                                {entry.category} · {formatDay(entry.date)}
                              </span>
                            </div>
                            <div className="person-entry-right">
                              <strong className="person-entry-amt">
                                {formatPrivacyMoney(entry.amount)}
                              </strong>
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs"
                                onClick={() => setEditing(entry._id)}
                              >
                                Edit
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>

                      <div className="person-debt-footer">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm btn-block"
                          onClick={() => openRepay(group)}
                        >
                          Record repayment
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {settled.length > 0 && (
        <section className="pending-section">
          <div className="section-head-row">
            <h2>Recently settled</h2>
          </div>
          <div className="settled-card card">
            {settled.slice(0, 6).map((p) => (
              <div key={p._id} className="settled-item-row">
                <div>
                  <strong>{p.personName}</strong>
                  <span className="settled-item-sub">
                    {p.note?.trim() || p.category} · {formatDay(p.date)}
                  </span>
                </div>
                <span className="settled-item-amt">{formatPrivacyMoney(p.amount)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* PERSON REPAYMENT MODAL (Full & Partial) */}
      {repayingGroup && (
        <div className="modal-backdrop" role="presentation" onClick={closeRepay}>
          <div
            className="modal"
            role="dialog"
            aria-label="Record repayment"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 style={{ margin: 0 }}>Record repayment</h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={closeRepay}>
                ×
              </button>
            </div>

            <p className="modal-sub-note">
              <strong>{repayingGroup.personName}</strong> owes you{' '}
              <strong>{formatPrivacyMoney(repayingGroup.totalAmount)}</strong>
            </p>

            <form onSubmit={doRepay}>
              <div className="repay-mode-tabs" role="tablist" aria-label="Repayment type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={repayMode === 'full'}
                  className={`repay-mode-tab ${repayMode === 'full' ? 'active' : ''}`}
                  onClick={() => {
                    setRepayMode('full');
                    setRepayAmount(String(repayingGroup.totalAmount));
                    setRepayErr('');
                  }}
                >
                  Full ({formatPrivacyMoney(repayingGroup.totalAmount)})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={repayMode === 'partial'}
                  className={`repay-mode-tab ${repayMode === 'partial' ? 'active' : ''}`}
                  onClick={() => {
                    setRepayMode('partial');
                    setRepayAmount('');
                    setRepayErr('');
                  }}
                >
                  Partial
                </button>
              </div>

              {repayMode === 'partial' && (
                <div className="field">
                  <label className="label" htmlFor="partial-repay-input">
                    Amount received (₹)
                  </label>
                  <input
                    id="partial-repay-input"
                    autoFocus
                    className="input"
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={repayingGroup.totalAmount}
                    value={repayAmount}
                    onChange={(e) => {
                      setRepayAmount(e.target.value);
                      setRepayErr('');
                    }}
                    placeholder={`Up to ${formatPrivacyMoney(repayingGroup.totalAmount)}`}
                    required
                  />
                  {partialParsed > 0 && partialParsed < repayingGroup.totalAmount && (
                    <p className="hint" style={{ marginTop: 6 }}>
                      {formatPrivacyMoney(remainingAfterPartial)} will remain pending for{' '}
                      {repayingGroup.personName}.
                    </p>
                  )}
                </div>
              )}

              <div className="field">
                <label className="label" htmlFor="repay-account-select">
                  Receive into account
                </label>
                <select
                  id="repay-account-select"
                  className="input"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                >
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({formatPrivacyMoney(a.balance)})
                    </option>
                  ))}
                </select>
              </div>

              {repayErr && <p className="error-text">{repayErr}</p>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={repayBusy}
                  onClick={closeRepay}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={repayBusy}>
                  {repayBusy
                    ? 'Saving…'
                    : repayMode === 'full'
                      ? `Record ${formatPrivacyMoney(repayingGroup.totalAmount)} repayment`
                      : partialParsed > 0
                        ? `Record ${formatPrivacyMoney(partialParsed)} partial`
                        : 'Record partial repayment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingItem && (
        <EditPendingModal
          key={editingItem._id}
          item={editingItem}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
