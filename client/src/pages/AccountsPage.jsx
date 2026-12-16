import AnimatedMoney from '../components/AnimatedMoney.jsx';
import { Wifi as Contactless, CreditCard } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { useQuickAdd } from '../context/QuickAddContext.jsx';
import { formatOrdinalDay, toLocalDateKey } from '../utils/dates.js';
import HeaderActions from '../components/HeaderActions.jsx';

export default function AccountsPage() {
  const navigate = useNavigate();
  const { formatPrivacyMoney, formatHeroMoney, amountsHidden } = usePrivacy();
  const { openQuickAdd } = useQuickAdd();

  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newAccType, setNewAccType] = useState('custom');
  const [newCreditLimit, setNewCreditLimit] = useState('');
  const [newBillingDate, setNewBillingDate] = useState('1');
  const [newDueDate, setNewDueDate] = useState('15');
  const [editing, setEditing] = useState(null);
  const [editName, setEditName] = useState('');
  const [adjusting, setAdjusting] = useState(null);
  const [newBalanceStr, setNewBalanceStr] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustDate, setAdjustDate] = useState(() => toLocalDateKey());
  const [adjustBusy, setAdjustBusy] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [accs, cats] = await Promise.all([api.accounts(), api.categories()]);
    setAccounts(Array.isArray(accs) ? accs : []);
    setCategories(Array.isArray(cats) ? cats : []);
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

  useEffect(() => {
    if (!openMenuId) return undefined;
    const close = () => setOpenMenuId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [openMenuId]);

  const liquidAccounts = useMemo(() => accounts.filter((a) => a.type !== 'credit'), [accounts]);
  const creditCards = useMemo(() => accounts.filter((a) => a.type === 'credit'), [accounts]);

  const totalAssets = useMemo(
    () => liquidAccounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
    [liquidAccounts],
  );
  const totalLiabilities = useMemo(
    () =>
      creditCards.reduce(
        (sum, a) => sum + (Number(a.billedAmount) || 0) + (Number(a.unbilledAmount) || 0),
        0,
      ),
    [creditCards],
  );
  const netWorth = totalAssets - totalLiabilities;

  const addAccount = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setErr('');
    try {
      await api.createAccount({
        name: newName.trim(),
        type: newAccType,
        creditLimit: newAccType === 'credit' ? Number(newCreditLimit) : undefined,
        billingDate: newAccType === 'credit' ? Number(newBillingDate) : undefined,
        dueDate: newAccType === 'credit' ? Number(newDueDate) : undefined,
      });
      setNewName('');
      setNewAccType('custom');
      setNewCreditLimit('');
      window.dispatchEvent(new CustomEvent('spendly-data-changed'));
      await load();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const saveEdit = async (id) => {
    if (!editName.trim()) {
      setEditing(null);
      return;
    }
    setErr('');
    try {
      await api.updateAccount(id, { name: editName.trim() });
      setEditing(null);
      window.dispatchEvent(new CustomEvent('spendly-data-changed'));
      await load();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const remove = async (id) => {
    if (
      !window.confirm(
        'Delete this account? Only accounts with zero balance and no history can be deleted.',
      )
    ) {
      return;
    }
    setErr('');
    try {
      await api.deleteAccount(id);
      window.dispatchEvent(new CustomEvent('spendly-data-changed'));
      await load();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const openAdjust = (a) => {
    setAdjusting(a);
    setNewBalanceStr(String(a.balance));
    setAdjustNote('');
    setAdjustDate(toLocalDateKey());
  };

  const submitAdjust = async (e) => {
    e.preventDefault();
    if (!adjusting) return;
    const newBal = Number(newBalanceStr);
    if (Number.isNaN(newBal)) {
      setErr('Enter a valid balance');
      return;
    }
    setErr('');
    setAdjustBusy(true);
    try {
      await api.updateAccountBalance({
        accountId: adjusting._id,
        newBalance: newBal,
        date: new Date(`${adjustDate}T12:00:00`).toISOString(),
        note: adjustNote.trim(),
      });
      setAdjusting(null);
      window.dispatchEvent(new CustomEvent('spendly-data-changed'));
      await load();
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setAdjustBusy(false);
    }
  };

  const addCategory = async (e) => {
    e.preventDefault();
    if (!newCat.trim()) return;
    setErr('');
    try {
      await api.addCategory(newCat.trim());
      setNewCat('');
      await load();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const removeCategory = async (name) => {
    if (!window.confirm(`Delete category "${name}"?`)) return;
    setErr('');
    try {
      await api.deleteCategory(name);
      await load();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  return (
    <div className="page-container">
      <header className="top-bar">
        <h1 className="page-title">Accounts</h1>
        <a className="btn btn-ghost jump" href="#new-acc-form">
          + New account
        </a>
        <HeaderActions />
      </header>

      <section className="balance-card balance-card--compact">
        <span className="balance-card-label">Net worth today</span>
        <div className="balance-card-amount"><AnimatedMoney value={netWorth} hero/></div>
        <div className="balance-details">
          <span>
            Cash &amp; bank<b>{formatPrivacyMoney(totalAssets)}</b>
          </span>
          <span>
            Card dues<b>{formatPrivacyMoney(totalLiabilities)}</b>
          </span>
        </div>
      </section>

      {err && <p className="error-text">{err}</p>}

      {/* SECTION 1: MONEY YOU HAVE */}
      <section className="accounts-section">
        <div className="section-head-row">
          <div>
            <h2>Cash &amp; bank</h2>
            <p className="section-sub">Available balances across cash and bank accounts</p>
          </div>
          <strong className="section-total type-income">{formatPrivacyMoney(totalAssets)}</strong>
        </div>

        {liquidAccounts.length === 0 ? (
          <div className="card empty-inline">No cash or bank accounts yet.</div>
        ) : (
          <div className="accounts-stack">
            {liquidAccounts.map((a) => (
              <div key={a._id} className={'card account-card bank-' + a.type}>
                <div className="account-card-top">
                  <div className="chip-art" aria-hidden="true" />
                  <Contactless className="contactless" size={24} />
                  <div className="account-card-meta">
                    {editing === a._id ? (
                      <input
                        autoFocus
                        className="input input-sm"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onBlur={() => saveEdit(a._id)}
                        onKeyDown={(e) => e.key === 'Enter' && saveEdit(a._id)}
                      />
                    ) : (
                      <h3 className="account-card-name">{a.name}</h3>
                    )}
                    <span className="account-type-pill">
                      {{ custom: 'Account', online: 'Bank', cash: 'Cash', card: 'Card' }[a.type] ||
                        a.type}
                    </span>
                  </div>

                  <div className="account-card-balance">
                    <span className="account-bal-caption">Available balance</span>
                    <strong className="account-bal-num"><AnimatedMoney value={a.balance}/></strong>
                  </div>
                </div>

                <div className="account-card-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => navigate(`/?accountId=${a._id}`)}
                  >
                    Transactions
                  </button>
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => openAdjust(a)}>
                    Adjust balance
                  </button>
                  <div className="account-more-wrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      aria-label={`More actions for ${a.name}`}
                      onClick={() => setOpenMenuId((cur) => (cur === a._id ? null : a._id))}
                    >
                      ⋯
                    </button>
                    {openMenuId === a._id && (
                      <div className="ledger-menu-popover">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setEditing(a._id);
                            setEditName(a.name);
                          }}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => {
                            setOpenMenuId(null);
                            remove(a._id);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 2: CREDIT CARDS */}
      <section className="accounts-section">
        <div className="section-head-row">
          <div>
            <h2>Credit cards</h2>
            <p className="section-sub">Billed statements, unbilled spending, and due dates</p>
          </div>
          <strong className="section-total type-expense">{formatPrivacyMoney(totalLiabilities)}</strong>
        </div>

        {creditCards.length === 0 ? (
          <div className="card empty-inline">
            No credit cards added. Add one below to track billed &amp; unbilled dues.
          </div>
        ) : (
          <div className="accounts-stack">
            {creditCards.map((a) => {
              const billed = Number(a.billedAmount) || 0;
              const unbilled = Number(a.unbilledAmount) || 0;
              const used = billed + unbilled;
              const limit = Number(a.creditLimit) || 0;
              const progress = limit > 0 ? Math.min(100, Math.max(0, (used / limit) * 100)) : 0;

              return (
                <div key={a._id} className="card account-card credit-card-item">
                  <div className="account-card-top">
                    <div className="chip-art" aria-hidden="true" />
                    <Contactless className="contactless" size={24} />
                    <div className="account-card-meta">
                      {editing === a._id ? (
                        <input
                          autoFocus
                          className="input input-sm"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onBlur={() => saveEdit(a._id)}
                          onKeyDown={(e) => e.key === 'Enter' && saveEdit(a._id)}
                        />
                      ) : (
                        <h3 className="account-card-name">{a.name}</h3>
                      )}
                      <span className="credit-due-badge">
                        Due {formatOrdinalDay(a.dueDate)} of month
                      </span>
                    </div>

                    <div className="account-card-balance">
                      <span className="account-bal-caption">Total dues</span>
                      <strong className={`account-bal-num ${used > 0 ? 'type-expense' : ''}`}>
                        <AnimatedMoney value={used}/>
                      </strong>
                    </div>
                  </div>

                  <div className="credit-info">
                    <div className="credit-stats-grid">
                      <div className="credit-stat-box">
                        <span>Billed</span>
                        <strong>{formatPrivacyMoney(billed)}</strong>
                      </div>
                      <div className="credit-stat-box">
                        <span>Unbilled</span>
                        <strong>{formatPrivacyMoney(unbilled)}</strong>
                      </div>
                      <div className="credit-stat-box">
                        <span>Credit limit</span>
                        <strong>{limit > 0 ? formatPrivacyMoney(limit) : 'Not set'}</strong>
                      </div>
                    </div>

                    {!amountsHidden && limit > 0 && (
                      <div className="credit-usage">
                        <span>Credit used</span>
                        <strong>{Number(((used / limit) * 100).toFixed(1))}%</strong>
                        <div className="budget-track">
                          <div
                            className={`budget-fill ${progress > 80 ? 'over' : ''}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                    {a.billingDate && (
                      <small className="cycle">
                        <CreditCard size={15} /> Statement on the {formatOrdinalDay(a.billingDate)} · Due
                        on the {formatOrdinalDay(a.dueDate)}
                      </small>
                    )}
                  </div>
                  <div className="account-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() =>
                        openQuickAdd({
                          mode: 'transfer',
                          toAccountId: String(a._id),
                          defaultAmount: amountsHidden ? '' : billed > 0 ? billed : used > 0 ? used : '',
                        })
                      }
                    >
                      Record payment
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => navigate(`/?accountId=${a._id}`)}
                    >
                      Transactions
                    </button>
                    <div className="account-more-wrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        aria-label={`More actions for ${a.name}`}
                        onClick={() => setOpenMenuId((cur) => (cur === a._id ? null : a._id))}
                      >
                        ⋯
                      </button>
                      {openMenuId === a._id && (
                        <div className="ledger-menu-popover">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setEditing(a._id);
                              setEditName(a.name);
                            }}
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            className="danger"
                            onClick={() => {
                              setOpenMenuId(null);
                              remove(a._id);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ADD ACCOUNT & CUSTOM CATEGORIES */}
      <div className="accounts-forms-grid">
        <form id="new-acc-form" onSubmit={addAccount} className="card form-card">
          <h3>New account</h3>
          <div className="field">
            <label className="label">Type</label>
            <select className="input" value={newAccType} onChange={(e) => setNewAccType(e.target.value)}>
              <option value="custom">Cash / Bank account</option>
              <option value="credit">Credit card</option>
            </select>
          </div>
          <div className="field">
            <label className="label">Account name</label>
            <input
              className="input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. HDFC Bank"
              required
            />
          </div>
          {newAccType === 'credit' && (
            <>
              <div className="field">
                <label className="label">Credit limit (₹)</label>
                <input
                  className="input"
                  type="number"
                  value={newCreditLimit}
                  onChange={(e) => setNewCreditLimit(e.target.value)}
                  placeholder="e.g. 50000"
                  required
                />
              </div>
              <div className="two-col-fields">
                <div className="field">
                  <label className="label">Billing day</label>
                  <input
                    className="input"
                    type="number"
                    min="1"
                    max="31"
                    value={newBillingDate}
                    onChange={(e) => setNewBillingDate(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label className="label">Due day</label>
                  <input
                    className="input"
                    type="number"
                    min="1"
                    max="31"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            </>
          )}
          <button type="submit" className="btn btn-primary btn-block">
            Create account
          </button>
        </form>

        <form onSubmit={addCategory} className="card form-card">
          <h3>Custom categories</h3>
          <div className="field">
            <label className="label">New category</label>
            <input
              className="input"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="e.g. Subscriptions"
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block">
            Add category
          </button>

          {categories.some((c) => c.isCustom) && (
            <div className="custom-cat-tags">
              {categories
                .filter((c) => c.isCustom)
                .map((c) => (
                  <span key={c.name} className="custom-cat-tag">
                    {c.name}
                    <button
                      type="button"
                      aria-label={`Delete category ${c.name}`}
                      onClick={() => removeCategory(c.name)}
                    >
                      ×
                    </button>
                  </span>
                ))}
            </div>
          )}
        </form>
      </div>

      {/* BALANCE RECONCILIATION MODAL */}
      {adjusting && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => !adjustBusy && setAdjusting(null)}
        >
          <div className="modal" role="dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ margin: 0 }}>Adjust balance</h2>
              <button type="button" className="btn-close" onClick={() => setAdjusting(null)}>
                ×
              </button>
            </div>
            <p className="modal-sub-note">
              Reconcile <strong>{adjusting.name}</strong> (currently{' '}
              {formatPrivacyMoney(adjusting.balance)}).
            </p>
            <form onSubmit={submitAdjust}>
              <div className="field">
                <label className="label">Actual balance (₹)</label>
                <input
                  autoFocus
                  className="input"
                  type="number"
                  step="0.01"
                  value={newBalanceStr}
                  onChange={(e) => setNewBalanceStr(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label className="label">As of date</label>
                <input
                  className="input"
                  type="date"
                  value={adjustDate}
                  onChange={(e) => setAdjustDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label">Note</label>
                <input
                  className="input"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="Reason for adjustment"
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={adjustBusy}
                  onClick={() => setAdjusting(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={adjustBusy}>
                  {adjustBusy ? 'Saving…' : 'Update balance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
