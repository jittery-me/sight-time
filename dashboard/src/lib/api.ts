import { clearToken, getToken } from './auth';
export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    signal: options.signal ?? AbortSignal.timeout(15000),
  });
  if (response.status === 401) {
    clearToken();
    window.dispatchEvent(new Event('auth-expired'));
    throw new Error('Your sign-in expired. Sign in again to continue.');
  }
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? 'Request failed. Try again.');
  return data;
}
export const jsonBody = (value: unknown) => JSON.stringify(value);
export const localDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
export interface Device {
  id: string;
  name: string;
  lastSyncedAt: number | null;
  settingsCheckedAt: number | null;
  pairedAt: string | null;
  uninstalledAt: string | null;
  pairingExpiresAt: number | null;
}
export interface Site {
  domain: string;
  dailyMinutes: number;
}
export interface Usage {
  domain: string;
  date: string;
  minutes: number;
}
export interface Override {
  id: string;
  domain: string;
  date: string;
  extraMinutes: number;
}
