import { CalendarDays, ChevronLeft, ChevronRight, Download, FileSearch, X } from 'lucide-react';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { formatMonthLong } from '../utils/dates.js';
import { shiftMonth } from '../utils/format.js';
import { ledgerCsv } from '../utils/review.js';

export function MonthPicker({ month, change }) {
  return (
    <div className="month-picker">
      <button aria-label="Previous month" onClick={() => change(shiftMonth(month, -1))}>
        <ChevronLeft size={17} />
      </button>
      <label>
        <CalendarDays size={16} />
        {formatMonthLong(new Date(month + '-01T12:00:00'))}
        <input
          type="month"
          aria-label="Choose month"
          value={month}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              /* native control */
            }
          }}
          onChange={(e) => e.target.value && change(e.target.value)}
        />
      </label>
      <button aria-label="Next month" onClick={() => change(shiftMonth(month, 1))}>
        <ChevronRight size={17} />
      </button>
    </div>
  );
}

export function ExportButton({ txs, accounts, scope }) {
  const { amountsHidden } = usePrivacy();
  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([ledgerCsv(txs, accounts)], { type: 'text/csv;charset=utf-8' }),
    );
    link.download = 'Spendly-' + scope + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  return (
    <button
      className="btn btn-ghost btn-sm csv"
      disabled={amountsHidden || !txs.length}
      title={amountsHidden ? 'Show amounts to enable export' : 'Export ' + txs.length + ' records'}
      onClick={download}
    >
      <Download size={16} />
      Export CSV
    </button>
  );
}

export function Dialog({ title, close, children }) {
  return (
    <div className="modal-backdrop" onClick={close}>
      <div
        className="modal review-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-heading">
          <h2>{title}</h2>
          <button className="btn-close" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ children, action }) {
  return (
    <div className="empty empty-review">
      <span aria-hidden="true">
        <FileSearch size={31} />
      </span>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function Skeleton({ label = 'Loading transactions' }) {
  return (
    <div role="status" aria-label={label} className="skeleton">
      {[1, 2, 3].map((i) => (
        <span key={i} />
      ))}
    </div>
  );
}
