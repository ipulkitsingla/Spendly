import HomeScreenSettings from '../components/HomeScreenSettings.jsx';
import { ShieldCheck, CalendarDays, FileDown, Mail, LogOut } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { usePrivacy } from '../context/PrivacyContext.jsx';
import { api } from '../api.js';
import { monthKey } from '../utils/format.js';
import { downloadMonthStatementPdf, statementAccounts } from '../utils/pdfExport.js';
import { APP_VERSION } from '../utils/appMeta.js';
import ThemeToggle from '../components/ThemeToggle.jsx';
import HeaderActions from '../components/HeaderActions.jsx';

export default function ProfilePage() {
  const { user, logout, updateEmailPreferences, updatePayday, updateBudget } = useAuth();
  const {
    amountsHidden,
    blurAmounts,
    setBlurAmounts,
    faceLock,
    setFaceLock,
    credentialId,
    biometricReady,
    registerBiometric,
  } = usePrivacy();

  const [accounts, setAccounts] = useState([]);
  const [exportMonth, setExportMonth] = useState(() => monthKey());
  const [exportAccountId, setExportAccountId] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfErr, setPdfErr] = useState('');
  const [emailPrefSaving, setEmailPrefSaving] = useState('');
  const [emailPrefErr, setEmailPrefErr] = useState('');

  const [paydayDay, setPaydayDay] = useState(user?.paydayDayOfMonth || 1);
  const [paydayMsg, setPaydayMsg] = useState('');
  const [paydaySaving, setPaydaySaving] = useState(false);
  const [budgetVal, setBudgetVal] = useState(user?.monthlyBudget || 0);
  const [budgetMsg, setBudgetMsg] = useState('');
  const [budgetSaving, setBudgetSaving] = useState(false);

  useEffect(() => {
    if (user?.paydayDayOfMonth) setPaydayDay(user.paydayDayOfMonth);
    if (user?.monthlyBudget !== undefined) setBudgetVal(user.monthlyBudget);
  }, [user]);

  useEffect(() => {
    api
      .accounts()
      .then((accs) => setAccounts(Array.isArray(accs) ? accs : []))
      .catch(() => setAccounts([]));
  }, []);

  const onSavePayday = async () => {
    setPaydaySaving(true);
    setPaydayMsg('');
    try {
      await updatePayday(Number(paydayDay));
      setPaydayMsg('Payday saved.');
      setTimeout(() => setPaydayMsg(''), 3000);
    } catch (e) {
      setPaydayMsg(e?.message || 'Failed to update payday.');
    } finally {
      setPaydaySaving(false);
    }
  };

  const onSaveBudget = async () => {
    setBudgetSaving(true);
    setBudgetMsg('');
    try {
      await updateBudget(Number(budgetVal));
      setBudgetMsg('Budget saved.');
      setTimeout(() => setBudgetMsg(''), 3000);
    } catch (e) {
      setBudgetMsg(e?.message || 'Failed to update budget.');
    } finally {
      setBudgetSaving(false);
    }
  };

  const scopeLabel = useMemo(() => {
    if (!exportAccountId) return 'All accounts (net worth)';
    const a = accounts.find((x) => String(x._id) === String(exportAccountId));
    return a?.name || 'One account';
  }, [accounts, exportAccountId]);

  const onDownloadPdf = useCallback(async () => {
    setPdfErr('');
    setPdfLoading(true);
    try {
      const bundle = await api.transactions(exportMonth, exportAccountId || undefined);
      // Some accounts have only incoming transfers, repayments, or no activity.
      // Ask for their historical opening instead of using today's balance.
      const openings = {};
      const missing = statementAccounts(bundle, accounts).filter((row) => row.opening == null);
      for (let i = 0; i < missing.length; i += 3) {
        await Promise.all(
          missing.slice(i, i + 3).map(async ({ account }) => {
            const detail = await api.transactions(exportMonth, account._id).catch(() => null);
            if (detail && String(detail.accountId) === String(account._id))
              openings[account._id] = detail.openingBalance;
          }),
        );
      }
      downloadMonthStatementPdf({
        openings,
        month: exportMonth,
        bundle,
        userName: user?.name,
        userEmail: user?.email,
        scopeLabel,
        accounts,
      });
    } catch (e) {
      setPdfErr(e?.message || 'Could not build PDF. Try again when online.');
    } finally {
      setPdfLoading(false);
    }
  }, [exportMonth, exportAccountId, user, scopeLabel, accounts]);

  const emailPrefs = user?.emailPreferences || {
    monthlyStatement: true,
    expenseReminder: true,
    pendingDebtReminder: true,
    welcomeSignup: true,
  };

  const onTogglePref = useCallback(
    async (key) => {
      const next = !emailPrefs[key];
      setEmailPrefErr('');
      setEmailPrefSaving(key);
      try {
        await updateEmailPreferences({ [key]: next });
      } catch (e) {
        setEmailPrefErr(e?.message || 'Could not update email preferences.');
      } finally {
        setEmailPrefSaving('');
      }
    },
    [emailPrefs, updateEmailPreferences],
  );

  const togglePrivacy = () => {
    setBlurAmounts(!blurAmounts);
  };

  const toggleBiometric = async () => {
    if (faceLock) {
      setFaceLock(false);
    } else {
      try {
        await registerBiometric();
      } catch {
        /* ignore cancelled prompt */
      }
    }
  };

  return (
    <div className="page-container">
      <header className="top-bar">
        <h1 className="page-title">Settings</h1>
        <HeaderActions />
      </header>

      <section className="card profile-summary-card">
        <div className="profile-avatar-circle">{(user?.name || '?').slice(0, 1).toUpperCase()}</div>
        <div className="profile-identity">
          <h2>{user?.name}</h2>
          <p>{user?.email}</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={logout}>
          <LogOut size={16} /> Log out
        </button>
      </section>

      <div className="profile-sections">
        <HomeScreenSettings/>
        <section className="card profile-card-block">
          <h3>
            <ShieldCheck size={19} />
            Appearance &amp; privacy
          </h3>
          <div
            className="pref-list"
            onKeyDown={(e) => {
              if (e.target.matches('[role=button]') && ['Enter', ' '].includes(e.key)) {
                e.preventDefault();
                e.target.click();
              }
            }}
          >
            <div className="pref-row">
              <div className="pref-info">
                <span className="pref-title">Theme</span>
                <span className="pref-desc">Switch between light and dark mode</span>
              </div>
              <ThemeToggle inline />
            </div>

            <div className="pref-row" role="button" tabIndex={0} onClick={togglePrivacy}>
              <div className="pref-info">
                <span className="pref-title">Hide all amounts (privacy mode)</span>
                <span className="pref-desc">Mask balances, transactions, budget, and chart labels</span>
              </div>
              <div className={`pref-toggle ${blurAmounts ? 'on' : 'off'}`}>
                <div className="toggle-handle" />
              </div>
            </div>

            {biometricReady && (
              <div className="pref-row" role="button" tabIndex={0} onClick={toggleBiometric}>
                <div className="pref-info">
                  <span className="pref-title">Biometric balance lock</span>
                  <span className="pref-desc">Require Face / Touch ID to unlock net worth card</span>
                </div>
                <div className={`pref-toggle ${faceLock && credentialId ? 'on' : 'off'}`}>
                  <div className="toggle-handle" />
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="card profile-card-block">
          <h3>
            <FileDown size={19} />
            Monthly statement (PDF)
          </h3>
          <p className="card-desc">Download your transaction ledger as a PDF statement.</p>
          <div className="two-col-fields">
            <div className="field">
              <label className="label">Month</label>
              <input
                className="input"
                type="month"
                value={exportMonth}
                max={monthKey()}
                onChange={(e) => setExportMonth(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label">Scope</label>
              <select
                className="input"
                value={exportAccountId}
                onChange={(e) => setExportAccountId(e.target.value)}
              >
                <option value="">All accounts</option>
                {accounts.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={pdfLoading}
            onClick={onDownloadPdf}
          >
            {pdfLoading ? 'Building PDF…' : 'Download PDF statement'}
          </button>
          {pdfErr && <p className="error-text">{pdfErr}</p>}
        </section>

        <section className="card profile-card-block">
          <h3>
            <CalendarDays size={19} />
            Budget &amp; payday
          </h3>
          <div className="two-col-fields">
            <div className="field">
              <label className="label">Monthly expense budget (₹)</label>
              <input
                type="number"
                className="input"
                value={amountsHidden ? '' : budgetVal}
                disabled={amountsHidden}
                min="0"
                step="500"
                onChange={(e) => setBudgetVal(e.target.value)}
                placeholder={amountsHidden ? 'Hidden' : 'e.g. 30000'}
              />
            </div>
            <div className="field field-align-end">
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={budgetSaving || amountsHidden}
                onClick={onSaveBudget}
              >
                {budgetSaving ? 'Saving…' : 'Save budget'}
              </button>
            </div>
          </div>
          {budgetMsg && <p className="hint">{budgetMsg}</p>}

          <div className="two-col-fields" style={{ marginTop: 12 }}>
            <div className="field">
              <label className="label">Monthly payday</label>
              <select
                className="input"
                value={paydayDay}
                onChange={(e) => setPaydayDay(Number(e.target.value))}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Day {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="field field-align-end">
              <button
                type="button"
                className="btn btn-ghost btn-block"
                disabled={paydaySaving}
                onClick={onSavePayday}
              >
                {paydaySaving ? 'Saving…' : 'Save payday'}
              </button>
            </div>
          </div>
          {paydayMsg && <p className="hint">{paydayMsg}</p>}
        </section>

        <section className="card profile-card-block">
          <h3>
            <Mail size={19} />
            Email notifications
          </h3>
          {emailPrefErr && <p className="error-text">{emailPrefErr}</p>}
          <div
            className="pref-list"
            onKeyDown={(e) => {
              if (e.target.matches('[role=button]') && ['Enter', ' '].includes(e.key)) {
                e.preventDefault();
                e.target.click();
              }
            }}
          >
            {[
              {
                key: 'monthlyStatement',
                title: 'Monthly statement',
                desc: 'Auto-email on the 1st of each month',
              },
              { key: 'expenseReminder', title: 'Daily expense reminder', desc: 'Reminder at 9 PM' },
              {
                key: 'pendingDebtReminder',
                title: 'Pending debt alerts',
                desc: 'Summary at 10 PM when items exist',
              },
            ].map((pref) => (
              <div
                key={pref.key}
                className="pref-row"
                role="button"
                tabIndex={0}
                onClick={() => !emailPrefSaving && onTogglePref(pref.key)}
              >
                <div className="pref-info">
                  <span className="pref-title">{pref.title}</span>
                  <span className="pref-desc">{pref.desc}</span>
                </div>
                <div className={`pref-toggle ${emailPrefs[pref.key] ? 'on' : 'off'}`}>
                  <div className="toggle-handle" />
                </div>
              </div>
            ))}
          </div>
        </section>

        <p className="profile-version-note">Spendly • {APP_VERSION}</p>
      </div>
    </div>
  );
}
