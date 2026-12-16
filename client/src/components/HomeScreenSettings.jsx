import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Smartphone, Download, Copy, ArrowUpRight } from 'lucide-react';
import { shortcutItems, getInstallPrompt, clearInstallPrompt } from '../utils/shortcuts.js';
export default function HomeScreenSettings() {
  const [prompt, setPrompt] = useState(getInstallPrompt);
  const [installed, setInstalled] = useState(
    () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  );
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const web = /^https?:$/.test(location.protocol);
  useEffect(() => {
    const ready = () => setPrompt(getInstallPrompt());
    const done = () => {
      setInstalled(true);
      clearInstallPrompt();
      setPrompt(null);
    };
    const media = matchMedia('(display-mode: standalone)');
    const change = () => setInstalled(media.matches || navigator.standalone === true);
    window.addEventListener('spendly-install-ready', ready);
    window.addEventListener('appinstalled', done);
    media.addEventListener('change', change);
    return () => {
      window.removeEventListener('spendly-install-ready', ready);
      window.removeEventListener('appinstalled', done);
      media.removeEventListener('change', change);
    };
  }, []);
  async function install() {
    if (!prompt) return;
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setNotice(
        choice.outcome === 'accepted'
          ? 'Installation requested. Follow your browser’s confirmation.'
          : 'You can install later from your browser menu.',
      );
    } catch {
      setNotice('Use your browser menu to add Spendly to your Home Screen.');
    } finally {
      clearInstallPrompt();
      setPrompt(null);
      setBusy(false);
    }
  }
  async function copy(item) {
    try {
      await navigator.clipboard.writeText(new URL(item.path, location.origin).href);
      setNotice(item.name + ' link copied.');
    } catch {
      setNotice('Copy the shortcut address shown below.');
    }
  }
  return (
    <section className="card profile-card-block home-screen-settings">
      <h3>
        <Smartphone size={20} />
        Home screen shortcuts
      </h3>
      {installed ? (
        <p>Spendly is open as an installed app.</p>
      ) : (
        <p>Keep Spendly on your Home Screen for quick access.</p>
      )}
      {!installed && prompt && (
        <button className="btn btn-primary" onClick={install} disabled={busy}>
          <Download size={17} />
          {busy ? 'Opening installer…' : 'Install Spendly'}
        </button>
      )}
      <details open>
        <summary>Android</summary>
        <p>
          Open your hosted Spendly app in Chrome. Use Install Spendly above when available, or the
          browser menu’s Install app / Add to Home screen option. After installing, touch and hold its
          icon for quick actions where your launcher supports them.
        </p>
      </details>
      <details>
        <summary>iPhone and iPad</summary>
        <p>In Safari, tap Share, then Add to Home Screen. If shown, turn on Open as Web App.</p>
        <p>
          For a separate Expense, Income, Transfer or Accounts icon, copy its link below. In Apple
          Shortcuts, create a shortcut with the Open URLs action, paste the link, then choose Add to Home
          Screen from the shortcut’s details. These links open through your browser. You may need to sign
          in there.
        </p>
      </details>
      {!web && (
        <p className="hint">
          This preview cannot install the app. Open Settings on your hosted Spendly site to copy working
          links.
        </p>
      )}
      <div className="shortcut-links">
        {shortcutItems.map((item) => (
          <div key={item.path}>
            <Link className="btn btn-ghost" to={item.path}>
              {item.name}
              <ArrowUpRight size={16} />
            </Link>
            <button
              className="btn btn-ghost"
              disabled={!web}
              onClick={() => copy(item)}
              aria-label={'Copy ' + item.name + ' link'}
            >
              <Copy size={16} />
            </button>
            {web && (
              <input
                aria-label={item.name + ' address'}
                value={new URL(item.path, location.origin).href}
                readOnly
                onFocus={(e) => e.target.select()}
              />
            )}
          </div>
        ))}
      </div>
      <p className="hint">
        Quick actions open an editable form. Review the details and tap Save to record a transaction.
      </p>
      <p role="status">{notice}</p>
    </section>
  );
}
