import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getGoogleAuthUrl, parseTokenFromHash, setToken, clearToken, getToken } from '../lib/auth';
import { apiFetch, jsonBody } from '../lib/api';
export default function Login() {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    started = useRef(false);
  const navigate = useNavigate();
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const configured = !!clientId && !clientId.startsWith('CONFIGURE_');
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const hash = window.location.hash;
    if (hash) window.history.replaceState(null, '', '/login');
    void (async () => {
      try {
        const auth = parseTokenFromHash(hash);
        if (auth) {
          setBusy(true);
          setToken(auth.token, auth.expiresIn);
          await apiFetch('/auth/google', { method: 'POST', body: jsonBody({ token: auth.token }) });
          navigate('/dashboard', { replace: true });
        } else if (getToken()) navigate('/dashboard', { replace: true });
      } catch (error) {
        clearToken();
        setError(error instanceof Error ? error.message : 'Sign-in failed.');
      } finally {
        setBusy(false);
      }
    })();
  }, [navigate]);
  return (
    <div className="login-grid">
      <section className="intro">
        <p className="eyebrow">ROOM FOR REAL LIFE</p>
        <h1>A little balance, every day.</h1>
        <p>
          Set clear boundaries for screen time. Give your family more space for everything else.
        </p>
        <div className="balance-art" aria-hidden="true">
          <span>
            30<span>minutes of play</span>
          </span>
          <i>↗</i>
          <span>
            ∞<span>possibilities beyond</span>
          </span>
        </div>
      </section>
      <section className="card login-card">
        <p className="eyebrow">PARENT DASHBOARD</p>
        <h2>Welcome home</h2>
        <p>
          Manage daily limits, see today’s activity, and give a little extra time when it matters.
        </p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button
          className="primary"
          disabled={!configured || busy}
          onClick={() => {
            window.location.assign(getGoogleAuthUrl());
          }}
        >
          {busy ? 'Signing you in…' : 'Continue with Google'}
        </button>
        {!configured && (
          <p className="notice">Google sign-in is awaiting setup by the site owner.</p>
        )}
        <p className="fine">Your family’s activity stays private. No advertising. No data sales.</p>
        <a href="/privacy.html">Privacy policy</a>
      </section>
    </div>
  );
}
