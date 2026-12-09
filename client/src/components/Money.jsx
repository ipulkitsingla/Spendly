import { formatMoney } from '../utils/format.js';
import { usePrivacy } from '../context/PrivacyContext.jsx';

export default function Money({
  value,
  amount,
  prefix = '',
  abs = false,
  className = '',
  title,
  placeholder = '₹••••',
}) {
  const { isMasked } = usePrivacy();
  const num = Number(value ?? amount ?? 0);
  const formatted = `${prefix}${formatMoney(abs ? Math.abs(num) : num)}`;

  if (isMasked) {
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
