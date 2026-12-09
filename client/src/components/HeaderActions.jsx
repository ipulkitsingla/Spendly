import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function HeaderActions({ showCalc = true }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const initial = (user?.name || user?.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="header-actions-cluster">
      <button
        type="button"
        className="header-icon-btn"
        aria-label="Search transactions"
        title="Search"
        onClick={() => navigate('/search')}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </button>

      {showCalc && (
        <button
          type="button"
          className="header-icon-btn"
          aria-label="Toggle calculator"
          title="Calculator"
          onClick={() => window.dispatchEvent(new CustomEvent('spendly-toggle-calc'))}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="2" width="16" height="20" rx="2" />
            <line x1="8" y1="6" x2="16" y2="6" />
            <line x1="16" y1="14" x2="16" y2="18" />
            <path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01" />
          </svg>
        </button>
      )}

      <button
        type="button"
        className="header-avatar-btn"
        aria-label="Profile and settings"
        title="Profile"
        onClick={() => navigate('/profile')}
      >
        <span>{initial}</span>
      </button>
    </div>
  );
}
