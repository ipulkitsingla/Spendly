import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronRight,
  ChartNoAxesCombined,
  PiggyBank,
  Wallet,
  CalendarDays,
} from 'lucide-react';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { api } from '../api.js';
import { monthReview } from '../utils/review.js';
import { monthKey, shiftMonth } from '../utils/format.js';
import { Dialog } from './ReviewTools.jsx';

const monthName = (key) =>
  new Date(key + '-01T12:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

export default function Insights({ month, account, txs, budget }) {
  const { formatPrivacyMoney: money, amountsHidden } = usePrivacy();
  const [compare, setCompare] = useState(null);
  const [open, setOpen] = useState(false);
  const future = month > monthKey();
  const key = month + '/' + account;
  useEffect(() => {
    let alive = true;
    if (!future && !amountsHidden) {
      api
        .transactions(shiftMonth(month, -1), account || undefined)
        .then((bundle) => {
          if (alive) setCompare({ key, txs: bundle.transactions });
        })
        .catch(() => {
          if (alive) setCompare({ key, txs: null });
        });
    }
    return () => {
      alive = false;
    };
  }, [month, account, key, txs, future, amountsHidden]);
  const previous = compare?.key === key ? compare.txs : undefined;
  const { period, before, prior, full, allowance, savings, remainingDays, end, peak } = useMemo(
    () => monthReview(txs, previous, month, account ? 0 : budget),
    [txs, previous, month, budget, account],
  );
  if (amountsHidden) return null;
  const delta = before ? period.expense - before.expense : 0;
  const pct = before?.expense ? Math.round((Math.abs(delta) / before.expense) * 1000) / 10 : 0;
  const comparison =
    previous === undefined
      ? 'Comparing…'
      : !before
        ? 'Unavailable'
        : !previous.length
          ? 'No prior entries'
          : !delta
            ? 'No change'
            : (pct ? pct + '%' : money(Math.abs(delta))) + (delta > 0 ? ' more' : ' less');
  const daily = allowance !== null;
  const calendar =
    '/calendar?month=' + month + (account ? '&accountId=' + encodeURIComponent(account) : '');
  return (
    <>
      <button className="card insights" onClick={() => setOpen(true)} aria-label="Open monthly insights">
        <span>
          <i>
            <ChartNoAxesCombined size={19} />
          </i>
          <span>
            <small>{future ? 'Expenses' : 'Spending vs ' + monthName(prior).slice(0, 3)}</small>
            <b>{future ? money(full.expense) : comparison}</b>
          </span>
        </span>
        <span>
          <i>
            <PiggyBank size={20} />
          </i>
          <span>
            <small>{account ? 'Net flow' : 'Savings rate'}</small>
            <b>
              {account ? money(full.net) : savings === null ? '—' : Number(savings.toFixed(1)) + '%'}
            </b>
          </span>
        </span>
        <span>
          <i>
            <Wallet size={19} />
          </i>
          <span>
            <small>{daily ? 'Daily budget left' : 'Peak spend'}</small>
            <b>{money(daily ? allowance : peak.expense)}</b>
          </span>
        </span>
        <ChevronRight size={18} />
      </button>
      {open && (
        <Dialog title="Monthly insights" close={() => setOpen(false)}>
          {future ? (
            <p>Totals include entries already recorded for this future month.</p>
          ) : (
            <>
              <p className="hint">
                {end ? 'Both months compared through day ' + end + '.' : 'Comparing full months.'}{' '}
                {account ? 'Only the selected account is included.' : ''}
              </p>
              {before && previous.length ? (
                <div className="compare-table">
                  <div>
                    <b>Cash flow</b>
                    <b>{monthName(prior)}</b>
                    <b>{monthName(month)}</b>
                  </div>
                  {Object.entries({ income: 'Income', expense: 'Expenses', net: 'Net flow' }).map(
                    ([id, label]) => (
                      <div key={id}>
                        <span>{label}</span>
                        <strong>{money(before[id])}</strong>
                        <strong>{money(period[id])}</strong>
                      </div>
                    ),
                  )}
                </div>
              ) : (
                <p>
                  {previous === undefined
                    ? 'Loading the previous month…'
                    : before
                      ? 'No entries recorded in the previous month.'
                      : 'The previous month is unavailable. Reconnect and try again.'}
                </p>
              )}
            </>
          )}
          <h3>All entries for {monthName(month)}</h3>
          <p>
            Income minus expenses is <strong>{money(full.net)}</strong>.{' '}
            {savings !== null && !account
              ? 'That’s ' + Number(savings.toFixed(1)) + '% of income. '
              : ''}
            Transfers and card repayments are excluded.
          </p>
          {daily && (
            <p>
              {full.expense > budget
                ? 'Spending exceeds the budget by ' + money(full.expense - budget) + '.'
                : money(budget - full.expense) +
                  ' remains for ' +
                  remainingDays +
                  ' ' +
                  (remainingDays === 1 ? 'day' : 'days') +
                  ' including today. That averages ' +
                  money(allowance) +
                  ' per day.'}
            </p>
          )}
          {peak.expense > 0 && (
            <p>
              The highest spending day was {peak.day} {monthName(month)}, at{' '}
              <strong>{money(peak.expense)}</strong>.
            </p>
          )}
          <Link className="btn btn-ghost btn-block" to={calendar}>
            <CalendarDays size={17} />
            Explore calendar
            <ArrowUpRight size={16} />
          </Link>
        </Dialog>
      )}
    </>
  );
}
