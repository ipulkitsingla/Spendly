import AnimatedMoney from './AnimatedMoney.jsx';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronRight, ChartPie } from 'lucide-react';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { palette, flowColors as colors, spendingSlices, axisAmount } from '../utils/overview.js';


function Wash({ id, color }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity=".22" />
      <stop offset="100%" stopColor={color} stopOpacity=".01" />
    </linearGradient>
  );
}

export function Metric({ income, total, count, data, onClick }) {
  const { formatPrivacyMoney, amountsHidden } = usePrivacy();
  const Icon = income ? ArrowDownLeft : ArrowUpRight;
  const kind = income ? 'income' : 'expense';
  const color = colors[income ? 0 : 1];
  const Element = onClick ? 'button' : 'div';
  return (
    <Element className={'card metric ' + kind} onClick={onClick}>
      <span className="metric-heading">
        <i>
          <Icon size={19} />
        </i>
        {income ? 'Income' : 'Expenses'}
        {onClick && <ChevronRight size={16} />}
      </span>
      <strong><AnimatedMoney value={total}/></strong>
      <span className="metric-foot">
        {count} {count === 1 ? 'transaction' : 'transactions'}
        {!amountsHidden && data.length > 1 && count > 0 && (
          <span className="spark" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 3, bottom: 2, right: 2, left: 2 }}>
                <defs>
                  <Wash id={kind} color={color} />
                </defs>
                <Area
                  dataKey={kind}
                  type="monotone"
                  stroke={color}
                  strokeWidth={2}
                  fill={`url(#${kind})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </span>
        )}
      </span>
    </Element>
  );
}

export function FlowChart({ data, month, empty }) {
  const [daily, setDaily] = useState(false);
  const { amountsHidden, formatPrivacyMoney } = usePrivacy();
  const shortMonth = new Date(month + '-01T12:00:00').toLocaleString('en-GB', { month: 'short' });
  const keys = daily ? ['income', 'expense'] : ['received', 'spent'];
  return (
    <section className="card flow">
      <div className="panel-heading">
        <h2>Cash flow</h2>
        <label className="compact-select">
          <select
            aria-label="Cash flow view"
            value={daily ? 'day' : 'total'}
            onChange={(e) => setDaily(e.target.value === 'day')}
          >
            <option value="total">Running total</option>
            <option value="day">Daily</option>
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
      <div className="flow-meta">
        <span>
          <i style={{ background: colors[0] }} />
          Income
        </span>
        <span>
          <i style={{ background: colors[1] }} />
          Expenses
        </span>
      </div>
      <div className="flow-plot">
        {amountsHidden || empty ? (
          <p className="empty">
            {amountsHidden ? 'Amounts hidden' : 'Income and expenses will appear here.'}
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 7, right: 16, left: 0, bottom: 0 }}>
              <defs>
                {colors.map((color, i) => (
                  <Wash key={color} id={'area' + i} color={color} />
                ))}
              </defs>
              <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="4 4" />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tickMargin={9}
                minTickGap={22}
                tickFormatter={(v) => v + ' ' + shortMonth}
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={51}
                tickMargin={9}
                tickFormatter={axisAmount}
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ stroke: 'var(--muted)', strokeDasharray: '4 4' }}
                contentStyle={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  fontSize: 13,
                }}
                labelFormatter={(day) => day + ' ' + shortMonth}
                formatter={(value) => formatPrivacyMoney(value)}
              />
              {keys.map((key, i) => (
                <Area
                  key={key}
                  name={i ? 'Expenses' : 'Income'}
                  dataKey={key}
                  type="monotone"
                  stroke={colors[i]}
                  strokeWidth={2.7}
                  fill={`url(#area${i})`}
                  dot={data.length === 1}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

export function Spending({ entries, total, onDetails, children }) {
  const { amountsHidden, formatPrivacyMoney } = usePrivacy();
  const slices = spendingSlices(entries).map(([name, value]) => ({ name, value }));
  return (
    <section className="card spending">
      <div className="panel-heading">
        <h2>Spending</h2>
        <button className="btn-link" onClick={onDetails}>
          Details <ChevronRight size={15} />
        </button>
      </div>
      {total > 0 && !amountsHidden ? (
        <button className="spending-body" onClick={onDetails} aria-label="Spending breakdown">
          <span className="ring">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  innerRadius="72%"
                  outerRadius="100%"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={2.3}
                  cornerRadius={3}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {slices.map((item, i) => (
                    <Cell key={i} fill={palette[i]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <span>
              <small>Total</small>
              <strong><AnimatedMoney value={total}/></strong>
            </span>
          </span>
          <span className="ring-list">
            {slices.map(({ name, value }, i) => (
              <span key={i}>
                <i style={{ background: palette[i] }} />
                <span>{name}</span>
                <b>{Math.round((value / total) * 100)}%</b>
              </span>
            ))}
          </span>
        </button>
      ) : (
        <div className="no-expenses">
          <ChartPie size={32} />
          {amountsHidden ? 'Amounts hidden' : 'No expenses for this month'}
        </div>
      )}
      {children}
    </section>
  );
}
