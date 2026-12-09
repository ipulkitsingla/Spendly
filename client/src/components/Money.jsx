import { formatMoney } from '../utils/format.js';
import { usePrivacy } from '../context/PrivacyContext.jsx';

export default function Money({
  value,
  amount,
  prefix = '',
  abs = false,
  hero = false,
  className = '',
  title,
  placeholder = '₹••••',
}) {
  const { amountsHidden, heroBalanceHidden } = usePrivacy();
  const hidden = hero ? heroBalanceHidden : amountsHidden;
  const num = Number(value ?? amount ?? 0);
  const formatted = `${prefix}${formatMoney(abs ? Math.abs(num) : num)}`;

  if (hidden) {
    return (
      <span
        className={`masked-money ${className}`.trim()}
        title={title || 'Privacy mode active'}
        aria-label="Amount hidden"
      >
        {placeholder}
      </span>
    );
  }

  return (
    <span className={className} title={title}>
      {formatted}
    </span>
  );
}
