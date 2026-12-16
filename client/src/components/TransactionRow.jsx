import { useQuickAdd } from '../context/QuickAddContext.jsx';
import { duplicateOptions } from '../utils/review.js';
import { Copy, Pencil, Trash2, CloudUpload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import SwipeableRow from './SwipeableRow.jsx';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { formatTxTime } from '../utils/format.js';

import { formatActivityDayLabel, toLocalDateKey } from '../utils/dates.js';
import {
  ArrowLeftRight,
  Banknote,
  Bus,
  Clapperboard,
  CreditCard,
  HandCoins,
  HeartPulse,
  Plane,
  ReceiptText,
  ShoppingBag,
  Utensils,
  Wallet,
} from 'lucide-react';

const categories = {
  food: [Utensils, 'orange'],
  shopping: [ShoppingBag, 'lavender'],
  transport: [Bus, 'blue'],
  travel: [Plane, 'blue'],
  bills: [ReceiptText, 'yellow'],
  health: [HeartPulse, 'rose'],
  entertainment: [Clapperboard, 'lavender'],
  debt: [HandCoins, 'yellow'],
};
export function TxRowIcon({ category, type }) {
  const [Icon, color] =
    type === 'income'
      ? [Banknote, 'income']
      : type === 'transfer'
        ? [ArrowLeftRight, 'blue']
        : type === 'credit_payment'
          ? [CreditCard, 'lavender']
          : Object.hasOwn(categories, category?.toLowerCase())
            ? categories[category.toLowerCase()]
            : [Wallet, 'neutral'];
  return (
    <i className={'tx-glyph tx-glyph--' + color} aria-hidden="true">
      <Icon size={18} />
    </i>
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

export default function TransactionRow({ tx, accountsById, onEdit, onDelete, showDate = false }) {
  const { formatPrivacyMoney, amountsHidden } = usePrivacy();
  const { openQuickAdd } = useQuickAdd();
  const copy = amountsHidden ? null : duplicateOptions(tx, accountsById);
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
      <SwipeableRow
        onCopy={copy ? () => openQuickAdd(copy) : null}
        onEdit={() => onEdit?.(tx)}
        onDelete={() => onDelete?.(tx)}
      >
        <div
          role="button"
          tabIndex={0}
          className="ledger-row"
          onClick={() => onEdit?.(tx)}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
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
                  <CloudUpload size={15} aria-label="Waiting to sync" />
                </span>
              )}
            </span>
            <span className="ledger-row-sub">{display.subtitle}</span>
          </div>

          <div className="ledger-row-right">
            <span className={`ledger-row-amt ${display.amountClass}`}>
              {formatPrivacyMoney(display.absAmount, { prefix: display.prefix, abs: true })}
            </span>
            <span className="ledger-row-time">
              {showDate ? formatActivityDayLabel(toLocalDateKey(tx.date)) : display.timeLabel}
            </span>
          </div>

          <div
            className="ledger-row-menu-wrap"
            ref={menuRef}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setMenuOpen(false);
                menuRef.current?.querySelector('button')?.focus();
              }
            }}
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
                  <Pencil size={15} /> Edit
                </button>
                {copy && (
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openQuickAdd(copy);
                    }}
                  >
                    <Copy size={15} />
                    Duplicate
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete?.(tx);
                  }}
                >
                  <Trash2 size={15} /> Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </SwipeableRow>
    </li>
  );
}
