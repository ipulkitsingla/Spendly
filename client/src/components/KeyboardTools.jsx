import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Keyboard } from 'lucide-react';
import { Dialog } from './ReviewTools.jsx';
import { useQuickAdd } from '../context/QuickAddContext.jsx';

const shortcuts = [
  ['N', 'New transaction'],
  ['/', 'Search transactions'],
  ['C', 'Calendar'],
  ['?', 'Show shortcuts'],
  ['Esc', 'Close dialog'],
];
export default function KeyboardTools() {
  const [help, setHelp] = useState(false);
  const navigate = useNavigate();
  const { openQuickAdd } = useQuickAdd();
  useEffect(() => {
    function handle(e) {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.target.isContentEditable ||
        e.target.closest('input,textarea,select')
      )
        return;
      if (document.querySelector('[role="dialog"],[role="menu"],.biometric-overlay')) return;
      switch (e.key.toLowerCase()) {
        case 'n':
          openQuickAdd({ mode: 'expense' });
          break;
        case '/':
          navigate('/search', { state: { focusSearch: true } });
          break;
        case 'c':
          navigate('/calendar');
          break;
        case '?':
          setHelp(true);
          break;
        default:
          return;
      }
      e.preventDefault();
    }
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, [navigate, openQuickAdd]);
  return (
    <>
      <button
        className="keyboard-help"
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts"
        onClick={() => setHelp(true)}
      >
        <Keyboard size={19} />
        <span>Shortcuts</span>
        <kbd>?</kbd>
      </button>
      {help &&
        createPortal(
          <Dialog title="Keyboard shortcuts" close={() => setHelp(false)}>
            {shortcuts.map(([key, label]) => (
              <div key={key} className="shortcut">
                {label}
                <kbd>{key}</kbd>
              </div>
            ))}
          </Dialog>,
          document.getElementById('root'),
        )}
    </>
  );
}
