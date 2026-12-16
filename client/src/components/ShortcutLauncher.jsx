import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuickAdd } from '../context/QuickAddContext.jsx';
export default function ShortcutLauncher() {
  const [params, setParams] = useSearchParams();
  const { openQuickAdd } = useQuickAdd();
  const last = useRef(null);
  const action = params.get('action');
  useEffect(() => {
    if (!action) {
      last.current = null;
      return;
    }
    if (last.current === action) return;
    last.current = action;
    if (['expense', 'income', 'transfer'].includes(action)) openQuickAdd({ mode: action });
    const next = new URLSearchParams(params);
    next.delete('action');
    setParams(next, { replace: true });
  }, [action, params, setParams, openQuickAdd]);
  return null;
}
