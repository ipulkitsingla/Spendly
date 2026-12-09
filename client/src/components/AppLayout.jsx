import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { browserOnline } from '../offline/networkState.js';
import { drainOutbox } from '../offline/sync.js';
import { outboxCount } from '../offline/store.js';
import { useQuickAdd } from '../context/QuickAddContext.jsx';
import QuickAddSheet from './QuickAddSheet.jsx';
import ThemeToggle from './ThemeToggle.jsx';

export default function AppLayout() {
  const [online, setOnline] = useState(() => browserOnline());
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const { openQuickAdd, toast, dismissToast } = useQuickAdd();

  const refreshSyncState = useCallback(async () => {
    try {
      const count = await outboxCount();
      setPendingSyncCount(count);
      return count;
    } catch {
      return 0;
    }
  }, []);

  const runSync = useCallback(async () => {
    if (!browserOnline()) return;
    const count = await refreshSyncState();
    if (count <= 0) {
      setSyncError('');
      return;
    }
    setSyncing(true);
    setSyncError('');
    try {
      const res = await drainOutbox();
      if (!res.ok) {
        setSyncError('Changes waiting to sync');
      }
    } catch {
      setSyncError('Sync needs attention');
    } finally {
      setSyncing(false);
      await refreshSyncState();
    }
  }, [refreshSyncState]);

  useEffect(() => {
    const onNetChange = () => {
      const isOnline = browserOnline();
      setOnline(isOnline);
      if (isOnline) runSync();
      else refreshSyncState();
    };
    const onDataChanged = () => {
      refreshSyncState();
    };
    const onSyncDone = () => {
      setSyncError('');
      refreshSyncState();
    };

    window.addEventListener('online', onNetChange);
    window.addEventListener('offline', onNetChange);
    window.addEventListener('spendly-data-changed', onDataChanged);
    window.addEventListener('spendly-sync-done', onSyncDone);

    refreshSyncState().then((c) => {
      if (c > 0 && browserOnline()) runSync();
    });

    return () => {
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
      window.removeEventListener('spendly-data-changed', onDataChanged);
      window.removeEventListener('spendly-sync-done', onSyncDone);
    };
  }, [refreshSyncState, runSync]);

  const showSyncBanner = !online || pendingSyncCount > 0 || syncing || Boolean(syncError);

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="desktop-rail">
        <div className="desktop-rail-brand">
          <div>
            <strong className="desktop-rail-title">Spendly</strong>
            <p className="desktop-rail-tagline">Personal money tracker</p>
          </div>
          <ThemeToggle inline />
        </div>

        <button
          type="button"
          className="desktop-rail-add-btn"
          aria-label="Add Transaction"
          onClick={() => openQuickAdd({ mode: 'expense' })}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Add Transaction</span>
        </button>

        <nav className="desktop-nav" aria-label="Primary navigation">
          <NavLink end to="/" className={({ isActive }) => (isActive ? 'active' : '')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9.5L12 3l9 6.5V20a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 20V9.5z" />
              <polyline points="9 21 9 12 15 12 15 21" />
            </svg>
            <span>Home</span>
          </NavLink>
          <NavLink to="/accounts" className={({ isActive }) => (isActive ? 'active' : '')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
            <span>Accounts</span>
          </NavLink>
          <NavLink to="/pending" className={({ isActive }) => (isActive ? 'active' : '')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            <span>Pending</span>
          </NavLink>
          <NavLink to="/stats" className={({ isActive }) => (isActive ? 'active' : '')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
            <span>Stats</span>
          </NavLink>
          <NavLink to="/search" className={({ isActive }) => (isActive ? 'active' : '')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span>Search</span>
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => (isActive ? 'active' : '')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>Profile</span>
          </NavLink>
        </nav>

        <button
          type="button"
          className="desktop-rail-tool-btn"
          onClick={() => window.dispatchEvent(new CustomEvent('spendly-toggle-calc'))}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="2" width="16" height="20" rx="2" />
            <line x1="8" y1="6" x2="16" y2="6" />
            <line x1="16" y1="14" x2="16" y2="18" />
            <path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01" />
          </svg>
          <span>Calculator</span>
        </button>
      </aside>

      {/* Main Content */}
      <div className="main-panel">
        {showSyncBanner && (
          <div
            className={`sync-banner ${!online || syncError ? 'sync-banner--warn' : 'sync-banner--info'}`}
            role="status"
          >
            <span className="sync-banner-text">
              {!online
                ? pendingSyncCount > 0
                  ? `Offline · ${pendingSyncCount} change${pendingSyncCount === 1 ? '' : 's'} waiting to sync`
                  : 'Offline · Viewing saved data on this device'
                : syncing
                  ? `Syncing ${pendingSyncCount || ''} offline changes…`
                  : syncError
                    ? `${syncError}${pendingSyncCount ? ` (${pendingSyncCount})` : ''}`
                    : `${pendingSyncCount} change${pendingSyncCount === 1 ? '' : 's'} waiting to sync`}
            </span>
            {online && !syncing && (pendingSyncCount > 0 || syncError) && (
              <button type="button" className="sync-banner-btn" onClick={runSync}>
                Sync now
              </button>
            )}
          </div>
        )}

        <Outlet />
      </div>

      {/* Mobile Bottom Nav: Home · Accounts · + · Pending · Stats */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        <NavLink end to="/" className={({ isActive }) => (isActive ? 'active' : '')}>
          <span className="nav-icon">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9.5L12 3l9 6.5V20a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 20V9.5z" />
              <polyline points="9 21 9 12 15 12 15 21" />
            </svg>
          </span>
          <span>Home</span>
        </NavLink>

        <NavLink to="/accounts" className={({ isActive }) => (isActive ? 'active' : '')}>
          <span className="nav-icon">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
          </span>
          <span>Accounts</span>
        </NavLink>

        <button
          type="button"
          className="bottom-nav-plus"
          aria-label="Quick add transaction"
          onClick={() => openQuickAdd({ mode: 'expense' })}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>

        <NavLink to="/pending" className={({ isActive }) => (isActive ? 'active' : '')}>
          <span className="nav-icon">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </span>
          <span>Pending</span>
        </NavLink>

        <NavLink to="/stats" className={({ isActive }) => (isActive ? 'active' : '')}>
          <span className="nav-icon">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </span>
          <span>Stats</span>
        </NavLink>
      </nav>

      {/* Direct Quick-Add Bottom Sheet */}
      <QuickAddSheet />

      {/* Confirmation Toast */}
      {toast && (
        <div
          className={`app-toast ${toast.tone === 'pending' ? 'app-toast--pending' : 'app-toast--success'}`}
          role="status"
          onClick={dismissToast}
        >
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
