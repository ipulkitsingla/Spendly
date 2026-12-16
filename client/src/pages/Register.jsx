import { safeReturn } from '../utils/shortcuts.js';
import PasswordInput from '../components/PasswordInput.jsx';
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = safeReturn(new URLSearchParams(location.search).get('returnTo'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await register(name, email, password);
      navigate(destination, { replace: true });
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="brand">
        <h1>Join Spendly</h1>
        <p>Create your personal money tracker.</p>
      </div>
      <form onSubmit={submit} className="card" method="post" action="/register">
        {err && <p style={{ color: 'var(--expense)', marginTop: 0, fontSize: '0.9rem' }}>{err}</p>}
        <div className="field">
          <label className="label" htmlFor="register-name">
            Name
          </label>
          <input
            id="register-name"
            name="name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="register-email">
            Email
          </label>
          <input
            id="register-email"
            name="email"
            className="input"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="register-password">
            Password
          </label>
          <PasswordInput
            id="register-password"
            name="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={6}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
          {busy ? 'Creating…' : 'Create account'}
        </button>
        <p style={{ textAlign: 'center', marginTop: 16, color: 'var(--muted)', fontSize: '0.9rem' }}>
          Already have an account?{' '}
          <Link to={'/login?returnTo=' + encodeURIComponent(destination)}>Sign in</Link>
        </p>
      </form>
    </div>
  );
}
