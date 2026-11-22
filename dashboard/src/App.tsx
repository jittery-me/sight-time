import { useSyncExternalStore } from 'react';
import { Routes, Route, Link, Navigate } from 'react-router-dom';
import { clearToken, getToken } from './lib/auth';
import Login from './pages/Login';
import Devices from './pages/Devices';
import DeviceDetail from './pages/DeviceDetail';
import './styles.css';
function subscribeAuth(update: () => void) {
  window.addEventListener('auth-expired', update);
  window.addEventListener('auth-changed', update);
  const timer = setInterval(update, 15000);
  return () => {
    window.removeEventListener('auth-expired', update);
    window.removeEventListener('auth-changed', update);
    clearInterval(timer);
  };
}
export default function App() {
  const token = useSyncExternalStore(subscribeAuth, getToken);
  return (
    <div className="app">
      <header className="site-header">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            ◷
          </span>{' '}
          Site Time Limiter
        </Link>
        <nav>
          {token && (
            <>
              <Link to="/dashboard">Devices</Link>
              <button
                className="text-button"
                onClick={() => {
                  clearToken();
                  window.dispatchEvent(new Event('auth-changed'));
                }}
              >
                Sign out
              </button>
            </>
          )}
        </nav>
      </header>
      <main>
        <Routes>
          <Route
            path="/"
            element={<Navigate to={getToken() ? '/dashboard' : '/login'} replace />}
          />
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={token ? <Devices /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/dashboard/:id"
            element={token ? <DeviceDetail /> : <Navigate to="/login" replace />}
          />
          <Route
            path="*"
            element={
              <section className="card">
                <h1>Page not found</h1>
                <Link to="/">Go home</Link>
              </section>
            }
          />
        </Routes>
      </main>
      <footer>
        <span>Small boundaries. Bigger days.</span>
        <a href="/privacy.html">Privacy policy</a>
      </footer>
    </div>
  );
}
