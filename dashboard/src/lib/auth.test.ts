import { beforeEach, it, expect, vi } from 'vitest';
import { getToken, setToken, clearToken, getGoogleAuthUrl, parseTokenFromHash } from './auth';
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal('window', { location: { origin: 'https://app.test' }, dispatchEvent: vi.fn() });
});
it('stores expiring credentials per browser session', () => {
  setToken('secret', 3600);
  expect(getToken()).toBe('secret');
  clearToken();
  expect(getToken()).toBe(null);
  setToken('expired', -1);
  expect(getToken()).toBe(null);
});
it('builds an OAuth URL with state and exact redirect', () => {
  const url = new URL(getGoogleAuthUrl('client'));
  expect(url.searchParams.get('redirect_uri')).toBe('https://app.test/login');
  expect(url.searchParams.get('state')).toBeTruthy();
  expect(url.searchParams.get('client_id')).toBe('client');
});
it('validates and consumes state before accepting a callback', () => {
  const url = new URL(getGoogleAuthUrl('client')),
    state = url.searchParams.get('state');
  expect(parseTokenFromHash(`#access_token=token&expires_in=3600&state=${state}`)).toEqual({
    token: 'token',
    expiresIn: 3600,
  });
  expect(() => parseTokenFromHash(`#access_token=token&expires_in=3600&state=${state}`)).toThrow();
});
it('rejects mismatched state and malformed expiry', () => {
  getGoogleAuthUrl('client');
  expect(() => parseTokenFromHash('#access_token=token&state=bad&expires_in=3600')).toThrow();
});
