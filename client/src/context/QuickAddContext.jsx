import { createContext, useCallback, useContext, useState } from 'react';

const QuickAddContext = createContext(null);

export function QuickAddProvider({ children }) {
  const [sheetConfig, setSheetConfig] = useState(null);
  const [toast, setToast] = useState(null);

  const openQuickAdd = useCallback((options = {}) => {
    setSheetConfig({
      accountId: options.accountId || '',
      date: options.date || '',
      defaultNote: options.defaultNote || '',
      duplicate: Boolean(options.duplicate),
      mode: options.mode || 'expense',
      toAccountId: options.toAccountId || '',
      fromAccountId: options.fromAccountId || '',
      defaultCategory: options.defaultCategory || '',
      defaultAmount: options.defaultAmount != null ? String(options.defaultAmount) : '',
      defaultPerson: options.defaultPerson || '',
    });
  }, []);

  const closeQuickAdd = useCallback(() => {
    setSheetConfig(null);
  }, []);

  const showToast = useCallback((message, tone = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 3400);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  return (
    <QuickAddContext.Provider
      value={{
        sheetConfig,
        openQuickAdd,
        closeQuickAdd,
        toast,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </QuickAddContext.Provider>
  );
}

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error('useQuickAdd must be used within QuickAddProvider');
  return ctx;
}
