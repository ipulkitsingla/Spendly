import { Link, useLocation } from 'react-router-dom';
import { Calculator, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useQuickAdd } from '../context/QuickAddContext.jsx';

export default function HeaderActions() {
  const { user } = useAuth();
  const { openQuickAdd } = useQuickAdd();
  const { pathname } = useLocation();
  const debt = pathname === '/pending';
  return (
    <div className="header-actions-cluster">
      <button
        type="button"
        className="btn btn-primary add-main"
        onClick={() =>
          openQuickAdd(debt ? { mode: 'pending', defaultCategory: 'Debt' } : { mode: 'expense' })
        }
      >
        <Plus size={19} /> {debt ? 'Add debt' : 'Add transaction'}
      </button>
      {pathname !== '/search' && (
        <Link to="/search" className="header-icon-btn" aria-label="Search transactions">
          <Search size={19} />
        </Link>
      )}
      <button
        className="header-icon-btn"
        aria-label="Toggle calculator"
        onClick={() => window.dispatchEvent(new CustomEvent('spendly-toggle-calc'))}
      >
        <Calculator size={18} />
      </button>
      <Link to="/profile" className="avatar" aria-label="Profile and settings">
        {(user.name || user.email).trim().slice(0, 1).toUpperCase()}
      </Link>
    </div>
  );
}
