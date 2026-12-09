import { useEffect, useRef, useState } from 'react';
import SwipeableRow from './SwipeableRow.jsx';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { formatTxTime } from '../utils/format.js';

export function TxRowIcon({ category, type }) {
  const cat = (category || '').toLowerCase();

  if (type === 'transfer') {
    return (
      <div className="tx-glyph tx-glyph--transfer" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 3L21 7L17 11" />
          <path d="M21 7H3" />
          <path d="M7 21L3 17L7 13" />
          <path d="M3 17H21" />
        </svg>
      </div>
    );
  }

  if (type === 'credit_payment') {
    return (
      <div className="tx-glyph tx-glyph--payment" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      </div>
    );
  }

  if (type === 'balance_update') {
    return (
      <div className="tx-glyph tx-glyph--neutral" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M8 12h8" />
          <path d="M12 8v8" />
        </svg>
      </div>
    );
  }

  if (type === 'income' || cat.includes('salary') || cat.includes('bonus')) {
    return (
      <div className="tx-glyph tx-glyph--income" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 19V5" />
          <path d="M5 12l7-7 7 7" />
        </svg>
      </div>
    );
  }

  if (
    cat.includes('food') ||
    cat.includes('drink') ||
    cat.includes('eat') ||
    cat.includes('restaurant') ||
    cat.includes('cafe') ||
    cat.includes('coffee') ||
    cat.includes('lunch') ||
    cat.includes('dinner')
  ) {
    return (
      <div className="tx-glyph tx-glyph--expense" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
          <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
          <line x1="6" y1="2" x2="6" y2="5" />
          <line x1="10" y1="2" x2="10" y2="5" />
          <line x1="14" y1="2" x2="14" y2="5" />
        </svg>
      </div>
    );
  }

  if (
    cat.includes('transport') ||
    cat.includes('travel') ||
    cat.includes('uber') ||
    cat.includes('ola') ||
    cat.includes('car') ||
    cat.includes('fuel') ||
    cat.includes('taxi') ||
    cat.includes('auto')
  ) {
    return (
      <div className="tx-glyph tx-glyph--expense" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="7" rx="2" />
          <path d="M5 11l2-5h10l2 5" />
          <circle cx="7.5" cy="15.5" r="1.5" />
          <circle cx="16.5" cy="15.5" r="1.5" />
        </svg>
      </div>
    );
  }

  if (
    cat.includes('shop') ||
    cat.includes('cloth') ||
    cat.includes('store') ||
    cat.includes('amazon') ||
    cat.includes('grocer')
  ) {
    return (
      <div className="tx-glyph tx-glyph--expense" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      </div>
    );
  }

  if (
    cat.includes('bill') ||
    cat.includes('rent') ||
    cat.includes('util') ||
    cat.includes('recharge') ||
    cat.includes('elect') ||
    cat.includes('wifi')
  ) {
    return (
      <div className="tx-glyph tx-glyph--expense" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      </div>
    );
  }

  return (
    <div className="tx-glyph tx-glyph--neutral" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    </div>
  );
}

export function getTxDisplay(tx, accountsById = {}) {
  const note = tx.note?.trim();
  const fromName = tx.fromAccountName || accountsById[String(tx.fromAccountId)]?.name || 'Account';
  const toName = tx.toAccountName || accountsById[String(tx.toAccountId)]?.name || 'Account';
  const accName = tx.accountName || accountsById[String(tx.accountId)]?.name || 'Account';

  let title = note || tx.category || 'Transaction';
  let subtitle = `${tx.category || 'Other'} · ${accName}`;

  if (tx.type === 'transfer') {
    title = note || tx.category || 'Transfer';
    subtitle = `${fromName} → ${toName}`;
  } else if (tx.type === 'credit_payment') {
    title = note || 'Card payment';
    subtitle = `Card payment · ${fromName} → ${toName}`;
  } else if (tx.type === 'balance_update') {
    title = note || 'Balance update';
    subtitle = `Adjustment · ${accName}`;
  }

  const isExpense = tx.type === 'expense' || tx.type === 'credit_expense';
  const isIncome = tx.type === 'income';
  const isBalUpdate = tx.type === 'balance_update';

  let prefix = '';
  let amountClass = 'neutral';
  const absAmount = Math.abs(Number(tx.amount) || 0);

  if (isExpense) {
    prefix = '−';
    amountClass = 'expense';
  } else if (isIncome) {
    prefix = '+';
    amountClass = 'income';
  } else if (isBalUpdate) {
    const d = Number(tx.amount) || 0;
    prefix = d >= 0 ? '+' : '−';
    amountClass = d >= 0 ? 'income' : 'expense';
  }

  return {
    title,
    subtitle,
    prefix,
    absAmount,
    amountClass,
    timeLabel: formatTxTime(tx.date),
  };
}

export default function TransactionRow({ tx, accountsById, onEdit, onDelete }) {
  const { formatPrivacyMoney } = usePrivacy();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const display = getTxDisplay(tx, accountsById);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
    };
  }, [menuOpen]);

  return (
    <li className={`ledger-item ${menuOpen ? 'ledger-item--menu-open' : ''}`}>
      <SwipeableRow onEdit={() => onEdit?.(tx)} onDelete={() => onDelete?.(tx)}>
        <div
          role="button"
          tabIndex={0}
          className="ledger-row"
          onClick={() => onEdit?.(tx)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onEdit?.(tx);
            }
          }}
        >
          <TxRowIcon category={tx.category} type={tx.type} />

          <div className="ledger-row-mid">
            <span className="ledger-row-title">
              {display.title}
              {tx.pendingSync && (
                <span className="sync-chip-mini" title="Saved on device, waiting to sync">
                  ⏳
                </span>
              )}
            </span>
            <span className="ledger-row-sub">{display.subtitle}</span>
          </div>

          <div className="ledger-row-right">
            <span className={`ledger-row-amt ${display.amountClass}`}>
              {formatPrivacyMoney(display.absAmount, { prefix: display.prefix, abs: true })}
            </span>
            <span className="ledger-row-time">{display.timeLabel}</span>
          </div>

          <div
            className="ledger-row-menu-wrap"
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="ledger-menu-btn"
              aria-label={`Actions for ${display.title}`}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="12" cy="19" r="2" />
              </svg>
            </button>
            {menuOpen && (
              <div className="ledger-menu-popover" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit?.(tx);
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete?.(tx);
                  }}
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </SwipeableRow>
    </li>
  );
}
