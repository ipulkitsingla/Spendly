import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { useQuickAdd } from '../context/QuickAddContext.jsx';
import { formatMoney } from '../utils/format.js';
import { toLocalDateKey } from '../utils/dates.js';

const LAST_ACCOUNT_KEY = 'spendly_last_account_id';
const RECENT_CATS_KEY = 'spendly_recent_categories';
const DEFAULT_RECENT_CATS = ['Food', 'Transport', 'Shopping', 'Bills', 'Debt'];

function readLastAccountId() {
  try {
    return localStorage.getItem(LAST_ACCOUNT_KEY) || '';
  } catch {
    return '';
  }
}

function saveLastAccountId(id) {
  try {
    if (id) localStorage.setItem(LAST_ACCOUNT_KEY, String(id));
  } catch {
    /* ignore */
  }
}

function readRecentCategories() {
  try {
    const raw = localStorage.getItem(RECENT_CATS_KEY);
    if (!raw) return DEFAULT_RECENT_CATS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_RECENT_CATS;
  } catch {
    return DEFAULT_RECENT_CATS;
  }
}

function recordRecentCategory(catName) {
  if (!catName) return;
  try {
    const existing = readRecentCategories().filter((c) => c !== catName);
    const next = [catName, ...existing].slice(0, 6);
    localStorage.setItem(RECENT_CATS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export default function QuickAddSheet() {
  const { sheetConfig, closeQuickAdd, showToast } = useQuickAdd();
  const isOpen = Boolean(sheetConfig);

  const [mode, setMode] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [accountId, setAccountId] = useState('');
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [date, setDate] = useState(() => toLocalDateKey());
  const [note, setNote] = useState('');
  const [personName, setPersonName] = useState('');
  const [pendingOnly, setPendingOnly] = useState(false);

  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suggestedNotes, setSuggestedNotes] = useState([]);
  const [recentCats, setRecentCats] = useState(() => readRecentCategories());
  const [showAllCats, setShowAllCats] = useState(false);

  const [preparing, setPreparing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const amountRef = useRef(null);
  const dateRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const initMode = sheetConfig.mode === 'pending' ? 'expense' : sheetConfig.mode || 'expense';
    setMode(initMode);
    setAmount(sheetConfig.defaultAmount || '');
    setPreparing(true);
    setDate(sheetConfig.date || toLocalDateKey());
    setNote(sheetConfig.defaultNote || '');
    setPersonName(sheetConfig.defaultPerson || '');
    setPendingOnly(sheetConfig.mode === 'pending');
    setErr('');
    setShowAllCats(false);
    const storedRecent = readRecentCategories();
    setRecentCats(storedRecent);

    Promise.all([
      api.accounts().catch(() => []),
      api.categories().catch(() => []),
      api.notes().catch(() => []),
    ]).then(([accs, cats, notes]) => {
      if (cancelled) return;
      const accList = Array.isArray(accs) ? accs : [];
      const catList = Array.isArray(cats) && cats.length ? cats : [{ name: 'Food' }, { name: 'Other' }];
      setAccounts(accList);
      setCategories(catList);
      setSuggestedNotes(Array.isArray(notes) ? notes : []);

      const lastId = readLastAccountId();
      const nonCredit = accList.filter((a) => a.type !== 'credit');
      const fallbackAcc = nonCredit[0]?._id || accList[0]?._id || '';
      const validLast = accList.some((a) => String(a._id) === String(lastId)) ? lastId : fallbackAcc;
      setPreparing(false);
      const available = (id) => accList.some((a) => String(a._id) === String(id));
      const requested = sheetConfig.accountId;
      setAccountId(requested ? (available(requested) ? requested : '') : validLast);
      if (requested && !available(requested)) setErr('Select an available account.');

      const defaultFrom =
        sheetConfig.fromAccountId ||
        (nonCredit.some((a) => String(a._id) === String(validLast))
          ? validLast
          : nonCredit[0]?._id || accList[0]?._id || '');
      const defaultTo =
        sheetConfig.toAccountId ||
        accList.find((a) => String(a._id) !== String(defaultFrom))?._id ||
        accList[0]?._id ||
        '';
      setFromId(available(defaultFrom) ? defaultFrom : '');
      setToId(available(defaultTo) ? defaultTo : '');

      if (sheetConfig.mode === 'pending') {
        setCategory('Debt');
      } else if (sheetConfig.defaultCategory) {
        setCategory(sheetConfig.defaultCategory);
      } else if (initMode === 'income') {
        const hasSalary = catList.some((c) => c.name === 'Salary');
        setCategory(hasSalary ? 'Salary' : catList[0].name);
      } else {
        const firstRecentValid = storedRecent.find((rc) => catList.some((c) => c.name === rc));
        setCategory(firstRecentValid || catList[0].name);
      }
    });

    const timer = setTimeout(() => {
      amountRef.current?.focus({ preventScroll: true });
    }, 50);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, sheetConfig]);

  const orderedQuickCategories = useMemo(() => {
    const names = categories.map((c) => c.name);
    if (!names.length) return DEFAULT_RECENT_CATS.slice(0, 5);
    const chosen = [];
    for (const r of recentCats) {
      if (names.includes(r) && !chosen.includes(r)) chosen.push(r);
    }
    for (const d of DEFAULT_RECENT_CATS) {
      if (names.includes(d) && !chosen.includes(d)) chosen.push(d);
    }
    for (const n of names) {
      if (!chosen.includes(n)) chosen.push(n);
    }
    if (category && !chosen.slice(0, 5).includes(category)) chosen.unshift(category);
    return chosen.slice(0, 5);
  }, [categories, recentCats, category]);

  const orderedAccounts = useMemo(() => {
    const lastId = readLastAccountId();
    const list = mode === 'income' ? accounts.filter((a) => a.type !== 'credit') : accounts;
    const base = list.length ? list : accounts;
    return [...base].sort((a, b) => {
      if (String(a._id) === String(lastId)) return -1;
      if (String(b._id) === String(lastId)) return 1;
      return 0;
    });
  }, [accounts, mode]);

  if (!isOpen) return null;

  const selectedAccount = accounts.find((a) => String(a._id) === String(accountId));
  const toAccount = accounts.find((a) => String(a._id) === String(toId));
  const fromAccount = accounts.find((a) => String(a._id) === String(fromId));
  const isCardPayment = mode === 'transfer' && toAccount?.type === 'credit';
  const needsPerson = mode === 'expense' && (category === 'Debt' || pendingOnly);

  const numAmount = Number(amount);
  const hasValidAmount = amount.trim() !== '' && !Number.isNaN(numAmount) && numAmount > 0;
  const formattedBtnAmt = hasValidAmount ? formatMoney(numAmount) : '';

  let submitLabel = 'Save';
  if (mode === 'expense') {
    if (pendingOnly) {
      submitLabel = hasValidAmount ? `Save ${formattedBtnAmt} pending debt` : 'Save pending debt';
    } else {
      submitLabel = hasValidAmount ? `Save ${formattedBtnAmt} expense` : 'Save expense';
    }
  } else if (mode === 'income') {
    submitLabel = hasValidAmount ? `Save ${formattedBtnAmt} income` : 'Save income';
  } else if (mode === 'transfer') {
    if (isCardPayment) {
      submitLabel = hasValidAmount ? `Save ${formattedBtnAmt} card payment` : 'Save card payment';
    } else {
      submitLabel = hasValidAmount ? `Save ${formattedBtnAmt} transfer` : 'Save transfer';
    }
  }

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setErr('');
    if (nextMode !== 'expense') setPendingOnly(false);
    if (nextMode === 'income') {
      const nonCredit = accounts.filter((a) => a.type !== 'credit');
      if (selectedAccount?.type === 'credit' && nonCredit[0]) {
        setAccountId(nonCredit[0]._id);
      }
      if (categories.some((c) => c.name === 'Salary')) setCategory('Salary');
    } else if (nextMode === 'expense') {
      const firstRecent = recentCats.find((rc) => categories.some((c) => c.name === rc));
      setCategory(firstRecent || categories[0]?.name || 'Food');
    }
    setTimeout(() => amountRef.current?.focus({ preventScroll: true }), 20);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    if (preparing || busy) return;
    const num = Number(amount);
    if (amount.trim() === '' || Number.isNaN(num) || num <= 0) {
      setErr('Enter an amount greater than 0');
      amountRef.current?.focus({ preventScroll: true });
      return;
    }

    if (!date || Number.isNaN(new Date(date + 'T12:00:00').getTime())) {
      setErr('Choose a valid date.');
      return;
    }
    const todayLocal = toLocalDateKey();
    const finalDate =
      date === todayLocal ? new Date().toISOString() : new Date(`${date}T12:00:00`).toISOString();

    setBusy(true);
    try {
      let savedResult = null;
      let toastMsg = '';

      if (mode === 'expense' && pendingOnly) {
        if (!personName.trim()) {
          setErr('Person name is required');
          setBusy(false);
          return;
        }
        savedResult = await api.createPending({
          personName: personName.trim(),
          amount: num,
          category: category || 'Debt',
          date: finalDate,
          note: note.trim(),
        });
        toastMsg = savedResult?.pendingSync
          ? 'Saved on this device · Waiting to sync'
          : `Saved pending debt for ${personName.trim()}`;
      } else if (mode === 'transfer') {
        if (!fromAccount || !toAccount || fromId === toId) {
          setErr('Choose two different accounts');
          setBusy(false);
          return;
        }
        const txType = isCardPayment ? 'credit_payment' : 'transfer';
        savedResult = await api.createTransaction({
          type: txType,
          amount: num,
          category: isCardPayment ? 'Credit Payment' : 'Transfer',
          fromAccountId: fromId,
          toAccountId: toId,
          date: finalDate,
          note: note.trim(),
        });
        saveLastAccountId(fromId);
        toastMsg = savedResult?.pendingSync
          ? 'Saved on this device · Waiting to sync'
          : isCardPayment
            ? `Saved card payment to ${toAccount?.name || 'Card'}`
            : `Saved transfer · ${fromAccount?.name || 'From'} → ${toAccount?.name || 'To'}`;
      } else {
        if (!accountId || !selectedAccount) {
          setErr('Select an account');
          setBusy(false);
          return;
        }
        if (mode === 'expense' && category === 'Debt' && !personName.trim()) {
          setErr('Person name is required for Debt expenses');
          setBusy(false);
          return;
        }
        const txType =
          mode === 'expense' && selectedAccount?.type === 'credit' ? 'credit_expense' : mode;
        savedResult = await api.createTransaction({
          type: txType,
          amount: num,
          category: category || 'Other',
          accountId,
          date: finalDate,
          note: note.trim(),
        });
        saveLastAccountId(accountId);
        recordRecentCategory(category);

        let pendingRes = null;
        if (mode === 'expense' && category === 'Debt') {
          pendingRes = await api.createPending({
            personName: personName.trim(),
            amount: num,
            category: 'Debt',
            date: finalDate,
            note: note.trim(),
          });
        }
        const queued = savedResult?.pendingSync || pendingRes?.pendingSync;
        toastMsg = queued
          ? 'Saved on this device · Waiting to sync'
          : `Saved to ${selectedAccount?.name || 'account'}`;
      }

      window.dispatchEvent(new CustomEvent('spendly-data-changed'));
      closeQuickAdd();
      showToast(toastMsg, savedResult?.pendingSync ? 'pending' : 'success');
    } catch (ex) {
      setErr(ex.message || 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" role="presentation" onClick={() => !busy && closeQuickAdd()}>
      <div
        className="quick-add-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Quick add transaction"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle-bar" aria-hidden="true">
          <span />
        </div>

        {sheetConfig.duplicate && (
          <p className="copy-hint">New copy for today. Review the details before saving.</p>
        )}
        {/* Segmented mode tabs */}
        <div className="sheet-header-row">
          <div className="sheet-mode-tabs" role="tablist" aria-label="Transaction type">
            {[
              ['expense', 'Expense'],
              ['income', 'Income'],
              ['transfer', 'Transfer'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                className={`sheet-mode-tab ${mode === id ? 'active' : ''}`}
                onClick={() => handleModeChange(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="sheet-close-btn"
            aria-label="Close"
            onClick={() => !busy && closeQuickAdd()}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="sheet-form">
          {/* Hero Amount Input */}
          <div className="sheet-amount-wrap">
            <span className="sheet-currency">₹</span>
            <input
              ref={amountRef}
              type="text"
              inputMode="decimal"
              className="sheet-amount-input"
              placeholder="0"
              value={amount}
              onChange={(e) => {
                const v = e.target.value.replace(/[^0-9.]/g, '');
                const parts = v.split('.');
                const clean = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : v;
                setAmount(clean);
              }}
              aria-label="Amount in rupees"
            />
          </div>

          {err && (
            <p className="sheet-error" role="alert">
              {err}
            </p>
          )}

          {/* Account Chips */}
          {mode !== 'transfer' ? (
            !pendingOnly && (
              <div className="sheet-section">
                <div className="sheet-section-label">
                  <span>Account</span>
                  {selectedAccount?.type === 'credit' && (
                    <span className="sheet-inline-tag">Credit card</span>
                  )}
                </div>
                <div className="sheet-chips-row">
                  {orderedAccounts.map((acc) => {
                    const active = String(acc._id) === String(accountId);
                    return (
                      <button
                        key={acc._id}
                        type="button"
                        className={`sheet-chip ${active ? 'active' : ''}`}
                        aria-pressed={active}
                        onClick={() => setAccountId(String(acc._id))}
                      >
                        {acc.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          ) : (
            <div className="sheet-transfer-grid">
              <div className="sheet-section">
                <span className="sheet-section-label">From</span>
                <select
                  className="input sheet-compact-select"
                  aria-label="From account"
                  value={fromId}
                  onChange={(e) => setFromId(e.target.value)}
                >
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sheet-transfer-arrow" aria-hidden="true">
                →
              </div>
              <div className="sheet-section">
                <div className="sheet-section-label">
                  <span>To</span>
                  {isCardPayment && <span className="sheet-inline-tag">Card payment</span>}
                </div>
                <select
                  className="input sheet-compact-select"
                  aria-label="To account"
                  value={toId}
                  onChange={(e) => setToId(e.target.value)}
                >
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} {a.type === 'credit' ? '(Card)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Recent Category Chips */}
          {mode !== 'transfer' && (
            <div className="sheet-section">
              <div className="sheet-section-label">
                <span>Category</span>
                {categories.length > 5 && (
                  <button
                    type="button"
                    className="sheet-link-btn"
                    onClick={() => setShowAllCats((v) => !v)}
                  >
                    {showAllCats ? 'Fewer' : 'All categories'}
                  </button>
                )}
              </div>
              <div className="sheet-chips-row">
                {(showAllCats ? categories.map((c) => c.name) : orderedQuickCategories).map(
                  (catName) => {
                    const active = category === catName;
                    return (
                      <button
                        key={catName}
                        type="button"
                        className={`sheet-chip ${active ? 'active' : ''}`}
                        aria-pressed={active}
                        onClick={() => setCategory(catName)}
                      >
                        {catName}
                      </button>
                    );
                  },
                )}
              </div>
            </div>
          )}

          {/* Conditional Person Field for Debt */}
          {needsPerson && (
            <div className="sheet-section sheet-person-box">
              <div className="sheet-section-label">
                <span>Person</span>
                {mode === 'expense' && (
                  <label className="sheet-inline-check">
                    <input
                      type="checkbox"
                      checked={pendingOnly}
                      onChange={(e) => setPendingOnly(e.target.checked)}
                    />
                    <span>Track debt only</span>
                  </label>
                )}
              </div>
              <input
                type="text"
                className="input sheet-compact-input"
                placeholder="Who owes you? (e.g. Aman)"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                required
              />
            </div>
          )}

          {/* Compact Date + Note Row */}
          <div className="sheet-compact-meta">
            <div className="sheet-date-wrap">
              <input
                ref={dateRef}
                type="date"
                className="input sheet-date-input"
                value={date}
                onChange={(e) => {
                  if (e.target.value) setDate(e.target.value);
                }}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker?.();
                  } catch {
                    /* ignore browsers without showPicker or when triggered natively */
                  }
                }}
                aria-label="Transaction date"
              />
            </div>

            <div className="sheet-note-wrap">
              <input
                type="text"
                className="input sheet-compact-input"
                placeholder="Note (e.g. Lunch at canteen)"
                list={note.trim().length > 0 ? 'quick-add-notes' : undefined}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <datalist id="quick-add-notes">
                {suggestedNotes.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary sheet-submit-btn"
            disabled={busy || preparing}
          >
            {busy ? 'Saving…' : submitLabel}
          </button>
        </form>
      </div>
    </div>
  );
}
