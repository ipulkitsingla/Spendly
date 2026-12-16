import { useEffect, useRef, useState } from 'react';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { formatMoney } from '../utils/format.js';

export default function AnimatedMoney({ value, hero = false }) {
  const { amountsHidden, heroBalanceHidden } = usePrivacy();
  const hidden = hero ? heroBalanceHidden : amountsHidden;
  const target = Number(value) || 0;
  const [shown, setShown] = useState(0);
  const current = useRef(0);
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    let frame;
    if (hidden || reduced) {
      current.current = target;
      setShown(target);
      return;
    }
    const from = current.current;
    if (from === target) return;
    const start = performance.now();
    function tick(now) {
      const progress = Math.min(1, (now - start) / 650);
      const next = progress === 1 ? target : from + (target - from) * (1 - Math.pow(1 - progress, 3));
      current.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, hidden, reduced]);
  if (hidden) return <span aria-label="Amount hidden">₹••••</span>;
  const final = formatMoney(target);
  return (
    <span className="animated-money" role="img" aria-label={final}>
      <span aria-hidden="true" className="money-size">
        {final}
      </span>
      <span aria-hidden="true" className="money-ticker">
        {formatMoney(reduced ? target : shown)}
      </span>
    </span>
  );
}
