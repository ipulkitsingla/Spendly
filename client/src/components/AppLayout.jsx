import ShortcutLauncher from './ShortcutLauncher.jsx';
import KeyboardTools from './KeyboardTools.jsx';
import { CalendarDays, PanelLeftClose, PanelLeftOpen, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import useDialogKeyboard from './useDialogKeyboard.js';
import {
  LayoutGrid,
  Wallet,
  ArrowLeftRight,
  Clock3,
  ChartNoAxesColumn,
  Settings2,
  Calculator,
  Plus,
  ChevronsUpDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from './Brand.jsx';
import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { browserOnline } from '../offline/networkState.js';
import { drainOutbox } from '../offline/sync.js';
import { outboxCount } from '../offline/store.js';
import { useQuickAdd } from '../context/QuickAddContext.jsx';
import QuickAddSheet from './QuickAddSheet.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const navigation = [
  ['/', 'Overview', LayoutGrid],
  ['/search', 'Transactions', ArrowLeftRight],
  ['/accounts', 'Accounts', Wallet],
  ['/pending', 'Pending', Clock3],
  ['/stats', 'Analytics', ChartNoAxesColumn],
  ['/calendar', 'Calendar', CalendarDays],
];

function NavItem({ item: [path, title, Icon] }) {
  return (
    <NavLink to={path} end title={title} aria-label={title}>
      <Icon size={20} />
      {title}
    </NavLink>
  );
}

export default function AppLayout() {
  useDialogKeyboard();
  const { user } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const current = navigation.find(([path]) => path === pathname);
    document.title = (current?.[1] || 'Settings') + ' · Spendly';
  }, [pathname]);
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem('spendly_rail') === 'compact';
    } catch {
      return false;
    }
  });
  const toggleRail = () => {
    try {
      localStorage.setItem('spendly_rail', compact ? 'full' : 'compact');
    } catch {
      /* Session only. */
    }
    setCompact(!compact);
  };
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
    <div className={compact ? 'app-shell is-compact' : 'app-shell'}>
      <aside className="desktop-rail">
        <div className="rail-brand">
          <NavLink to="/" aria-label="Spendly" className="brand-link">
            <Brand />
          </NavLink>
          <button aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleRail}>
            {compact ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
        <nav className="desktop-nav" aria-label="Primary navigation">
          <small>Menu</small>
          {navigation.map((item) => (
            <NavItem key={item[0]} item={item} />
          ))}
          <small>Tools</small>
          <button
            title="Calculator"
            aria-label="Calculator"
            onClick={() => window.dispatchEvent(new CustomEvent('spendly-toggle-calc'))}
          >
            <Calculator size={20} /> Calculator
          </button>
          <NavLink to="/profile" title="Settings" aria-label="Settings">
            <Settings2 size={20} />
            Settings
          </NavLink>
        </nav>
        <footer className="rail-end">
          <KeyboardTools />
          <ThemeToggle inline label />
          <NavLink to="/profile" className="identity">
            <span className="avatar">{(user.name || user.email).trim().slice(0, 1).toUpperCase()}</span>
            <span>
              <strong>{user.name || 'Profile'}</strong>
              <small>{user.email}</small>
            </span>
            <ChevronsUpDown size={16} />
          </NavLink>
        </footer>
      </aside>

      <ShortcutLauncher/>
      {/* Main Content */}
      <div className="main-panel">
        {showSyncBanner && (
          <div
            className={`sync-banner ${!online || syncError ? 'sync-banner--warn' : 'sync-banner--info'}`}
            role="status"
          >
            <span className="sync-banner-text">
              {!online ? (
                <CloudOff size={17} />
              ) : syncing ? (
                <RefreshCw className="sync-spin" size={17} />
              ) : (
                <Cloud size={17} />
              )}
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

      <nav className="bottom-nav" aria-label="Mobile navigation">
        <NavItem item={navigation[0]} />
        <NavItem item={navigation[2]} />
        <button
          className="bottom-nav-plus"
          aria-label="Quick add transaction"
          onClick={() => openQuickAdd({ mode: 'expense' })}
        >
          <Plus />
        </button>
        <NavItem item={navigation[3]} />
        <NavItem item={navigation[4]} />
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
