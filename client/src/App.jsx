import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { PrivacyProvider } from './context/PrivacyContext.jsx';
import { QuickAddProvider } from './context/QuickAddContext.jsx';
import AppLayout from './components/AppLayout.jsx';
import Brand from './components/Brand.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import CalculatorWidget from './components/CalculatorWidget.jsx';
import { safeReturn } from './utils/shortcuts.js';
import { APP_VERSION } from './utils/appMeta.js';

const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const CalendarPage = lazy(() => import('./pages/CalendarPage.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const StatsPage = lazy(() => import('./pages/StatsPage.jsx'));
const AccountsPage = lazy(() => import('./pages/AccountsPage.jsx'));
const PendingPage = lazy(() => import('./pages/PendingPage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const SearchPage = lazy(() => import('./pages/SearchPage.jsx'));

function Loading() {
  return (
    <div className="auth-screen">
      <div className="loader-container">
        <div className="loader" />
        <p style={{ textAlign: 'center', color: 'var(--muted)', marginTop: 12 }}>Loading Spendly…</p>
      </div>
      <p className="app-version-loading">{APP_VERSION}</p>
    </div>
  );
}

function AuthPageShell({ children }) {
  return (
    <main className="welcome">
      <section className="landscape">
        <Brand />
        <p>
          Your money,
          <br />
          <em>in clear view.</em>
        </p>
      </section>
      <section className="credentials">
        <ThemeToggle />
        {children}
      </section>
    </main>
  );
}

function Protected({ children }) {
  const location = useLocation();
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user)
    return (
      <Navigate
        to={'/login?returnTo=' + encodeURIComponent(safeReturn(location.pathname + location.search))}
        replace
      />
    );
  return children;
}

export default function App() {
  const location = useLocation();
  const destination = safeReturn(new URLSearchParams(location.search).get('returnTo'));
  const { user, loading } = useAuth();

  return (
    <>
      <CalculatorWidget />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route
            path="/login"
            element={
              !loading && user ? (
                <Navigate to={destination} replace />
              ) : (
                <AuthPageShell>
                  <Login />
                </AuthPageShell>
              )
            }
          />
          <Route
            path="/register"
            element={
              !loading && user ? (
                <Navigate to={destination} replace />
              ) : (
                <AuthPageShell>
                  <Register />
                </AuthPageShell>
              )
            }
          />
          <Route
            path="/forgot-password"
            element={
              !loading && user ? (
                <Navigate to={destination} replace />
              ) : (
                <AuthPageShell>
                  <ForgotPassword />
                </AuthPageShell>
              )
            }
          />
          <Route
            path="/"
            element={
              <Protected>
                <PrivacyProvider>
                  <QuickAddProvider>
                    <AppLayout />
                  </QuickAddProvider>
                </PrivacyProvider>
              </Protected>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="stats" element={<StatsPage />} />
            <Route path="accounts" element={<AccountsPage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="pending" element={<PendingPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to={destination} replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
