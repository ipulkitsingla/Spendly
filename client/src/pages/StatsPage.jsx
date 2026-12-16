import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api.js';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { endOfMonth, endOfYear, formatMediumDate, startOfMonth, startOfYear } from '../utils/dates.js';
import HeaderActions from '../components/HeaderActions.jsx';

import { palette as COLORS, flowColors, spendingSlices, axisAmount } from '../utils/overview.js';

function rangeForPreset(preset, anchor = new Date()) {
  const now = new Date(anchor);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  if (preset === 'daily') {
    return { from: startOfToday, to: endOfToday, bucket: 'day' };
  }
  if (preset === 'weekly') {
    const from = new Date(startOfToday);
    from.setDate(from.getDate() - 6);
    return { from, to: endOfToday, bucket: 'day' };
  }
  if (preset === 'monthly') {
    return { from: startOfMonth(now), to: endOfMonth(now), bucket: 'day' };
  }
  if (preset === 'yearly') {
    return { from: startOfYear(now), to: endOfYear(now), bucket: 'month' };
  }
  return { from: startOfToday, to: endOfToday, bucket: 'day' };
}

export default function StatsPage() {
  const { isMasked, formatPrivacyMoney } = usePrivacy();
  const [preset, setPreset] = useState('monthly');
  const [summary, setSummary] = useState(null);
  const [series, setSeries] = useState([]);
  const [err, setErr] = useState('');

  const { from, to, bucket } = useMemo(() => rangeForPreset(preset), [preset]);

  const load = useCallback(async () => {
    setErr('');
    const fromIso = from.toISOString();
    const toIso = to.toISOString();
    const [sum, ts] = await Promise.all([
      api.statsSummary(fromIso, toIso),
      api.statsTimeseries(fromIso, toIso, bucket),
    ]);
    setSummary(sum);
    setSeries(Array.isArray(ts) ? ts : []);
  }, [from, to, bucket]);

  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, [load]);

  useEffect(() => {
    const h = () => load().catch(() => {});
    window.addEventListener('spendly-data-changed', h);
    return () => window.removeEventListener('spendly-data-changed', h);
  }, [load]);

  const pieData = useMemo(() => {
    if (!summary?.byCategory?.length) return [];
    const entries = summary.byCategory
      .filter((c) => c.expense > 0)
      .map((c) => ({ name: c.name, value: c.expense }))
      .sort((a, b) => b.value - a.value)
      .map(({ name, value }) => [name, value]);
    return spendingSlices(entries, 8).map(([name, value]) => ({ name, value }));
  }, [summary]);

  const topCategory = pieData[0] || null;
  const daysInRange = Math.max(1, Math.ceil((to - from) / (1000 * 60 * 60 * 24)));
  const dailyAvg = summary ? summary.totalExpense / daysInRange : 0;

  const renderTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="custom-chart-tooltip">
        {label && <p className="tooltip-label">{label}</p>}
        <div className="tooltip-items">
          {payload.map((entry, idx) => (
            <div key={idx} className="tooltip-item">
              <span className="dot" style={{ backgroundColor: entry.color || entry.payload?.fill }} />
              <span className="name">{entry.name}:</span>
              <span className="value">{formatPrivacyMoney(entry.value)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="page-container">
      <header className="top-bar">
        <h1 className="page-title">Analytics</h1>
        <HeaderActions />
      </header>

      <div className="stats-controls">
        <div className="pill-row">
          {[
            ['daily', 'Daily'],
            ['weekly', 'Weekly'],
            ['monthly', 'Monthly'],
            ['yearly', 'Yearly'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`pill ${preset === id ? 'active' : ''}`}
              onClick={() => setPreset(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="stats-date-range">
          {formatMediumDate(from)} — {formatMediumDate(to)}
        </p>
      </div>

      {err && <p className="error-text">{err}</p>}

      <div className="stats-overview-grid">
        <div className="card stat-card">
          <span className="label">Income</span>
          <strong className="value type-income">{formatPrivacyMoney(summary?.totalIncome || 0)}</strong>
        </div>
        <div className="card stat-card">
          <span className="label">Spent</span>
          <strong className="value type-expense">
            {formatPrivacyMoney(summary?.totalExpense || 0)}
          </strong>
        </div>
        <div className="card stat-card">
          <span className="label">Net flow</span>
          <strong className="value">{formatPrivacyMoney(summary?.net || 0)}</strong>
        </div>
      </div>

      <div className="stats-insights-grid">
        <div className="card insight-card">
          <div className="insight-body">
            <span className="label">Top category</span>
            <strong className="value">{topCategory ? topCategory.name : 'None'}</strong>
            {topCategory && <span className="sub">{formatPrivacyMoney(topCategory.value)} spent</span>}
          </div>
        </div>
        <div className="card insight-card">
          <div className="insight-body">
            <span className="label">Daily average</span>
            <strong className="value">{formatPrivacyMoney(dailyAvg)}</strong>
            <span className="sub">Over {daysInRange} days</span>
          </div>
        </div>
      </div>

      {isMasked ? (
        <p className="empty">Charts hidden in privacy mode.</p>
      ) : (
        <div className="charts-grid">
          <div className="card chart-card">
            <div className="chart-header">
              <strong>Where your money went</strong>
              <span className="sub">Spending by category</span>
            </div>
            {pieData.length === 0 ? (
              <p className="empty">No expense data in this range.</p>
            ) : (
              <>
                <div className="chart-wrapper">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="62%"
                        outerRadius="88%"
                        paddingAngle={4}
                        stroke="none"
                      >
                        {pieData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={renderTooltip} />
                      <Legend
                        verticalAlign="bottom"
                        height={74}
                        iconType="circle"
                        formatter={(name, entry) =>
                          isMasked
                            ? `${name}`
                            : `${name} (${formatPrivacyMoney(entry?.payload?.value || 0)})`
                        }
                        wrapperStyle={{ fontSize: 11, color: 'var(--muted)' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>

          <div className="card chart-card">
            <div className="chart-header">
              <strong>Income vs spending trend</strong>
              <span className="sub">{preset === 'yearly' ? 'Monthly totals' : 'Daily totals'}</span>
            </div>
            {series.length === 0 ? (
              <p className="empty">No trend data in this range.</p>
            ) : (
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis
                      dataKey="period"
                      tickFormatter={(value) =>
                        new Date(
                          value + (value.length === 7 ? '-01' : '') + 'T12:00:00',
                        ).toLocaleDateString('en-GB', {
                          month: 'short',
                          day: value.length === 7 ? undefined : 'numeric',
                        })
                      }
                      tick={{ fontSize: 11, fill: 'var(--muted)' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'var(--muted)' }}
                      width={54}
                      tickFormatter={axisAmount}
                    />
                    <Tooltip content={renderTooltip} />
                    <Area
                      type="monotone"
                      dataKey="income"
                      name="Income"
                      stroke={flowColors[0]}
                      fill={flowColors[0]}
                      fillOpacity={0.14}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      name="Spent"
                      stroke={flowColors[1]}
                      fill={flowColors[1]}
                      fillOpacity={0.14}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
