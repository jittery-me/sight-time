const TOKEN_KEY = 'stl-auth',
  STATE_KEY = 'stl-oauth-state';
export function setToken(token: string, expiresIn = 3600): void {
  sessionStorage.setItem(
    TOKEN_KEY,
    JSON.stringify({ token, expiresAt: Date.now() + expiresIn * 1000 }),
  );
  window.dispatchEvent(new Event('auth-changed'));
}
export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}
export function getToken(): string | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? 'null');
    if (data?.expiresAt > Date.now() && typeof data.token === 'string') return data.token;
  } catch {
    /* Invalid stored state is treated as signed out. */
  }
  clearToken();
  return null;
}
export function getGoogleAuthUrl(
  clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ??
    'CONFIGURE_WEB_CLIENT_ID.apps.googleusercontent.com',
): string {
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, JSON.stringify({ state, createdAt: Date.now() }));
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${window.location.origin}/login`,
    response_type: 'token',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  }).toString();
  return url.href;
}
export function parseTokenFromHash(hash: string): { token: string; expiresIn: number } | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (!params.has('access_token') && !params.has('error')) return null;
  const stored = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  const expected = stored ? JSON.parse(stored) : null;
  if (
    !expected ||
    params.get('state') !== expected.state ||
    Date.now() - expected.createdAt > 10 * 60000
  )
    throw new Error('Sign-in session expired. Please try again.');
  if (params.has('error')) throw new Error('Google sign-in was cancelled or denied.');
  const token = params.get('access_token'),
    expiresIn = Number(params.get('expires_in'));
  if (!token || !Number.isFinite(expiresIn) || expiresIn <= 0 || expiresIn > 86400)
    throw new Error('Invalid Google sign-in response.');
  return { token, expiresIn };
}
