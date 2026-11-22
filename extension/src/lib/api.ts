import { z } from 'zod';
import type { Settings, UsageRecord } from '../types';
import { todayKey } from './storage';
import { normalizeDomain } from './domains';
const siteSchema = z.object({
  domain: z
    .string()
    .max(253)
    .refine((d) => normalizeDomain(d) === d),
  dailyMinutes: z.number().int().min(1).max(1440),
});
const overrideSchema = z.object({
  domain: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  extraMinutes: z.number().int().min(1).max(1440),
});
export function apiUrl(settings: Settings, path: string): string {
  const url = new URL(settings.apiBaseUrl);
  if (
    url.protocol !== 'https:' &&
    !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
  )
    throw new Error('Use an HTTPS API address.');
  if (url.username || url.password) throw new Error('API addresses cannot include credentials.');
  return new URL(path, url.origin).href;
}
export async function apiRequest(
  settings: Settings,
  path: string,
  body?: unknown,
  token = settings.deviceToken,
): Promise<Record<string, unknown>> {
  const response = await fetch(apiUrl(settings, path), {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
    credentials: 'omit',
  });
  const data = (await response.json()) as Record<string, unknown>;
  if (!response.ok)
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : response.status === 401
          ? 'Device authentication expired. Reconnect this browser.'
          : 'Server request failed',
    );
  return data;
}
export async function fetchSettings(settings: Settings, date = todayKey()) {
  return z
    .object({ sites: z.array(siteSchema).max(100), overrides: z.array(overrideSchema) })
    .parse(
      await apiRequest(
        settings,
        `/api/settings/${encodeURIComponent(settings.deviceId)}?date=${date}`,
      ),
    );
}
export async function fetchOverrides(settings: Settings, date = todayKey()) {
  return z
    .object({ overrides: z.array(overrideSchema) })
    .parse(
      await apiRequest(
        settings,
        `/api/overrides/${encodeURIComponent(settings.deviceId)}?date=${date}`,
      ),
    ).overrides;
}
export async function reportUsage(settings: Settings, records: UsageRecord[]): Promise<void> {
  for (let i = 0; i < records.length; i += 100)
    await apiRequest(settings, '/api/usage/batch', { records: records.slice(i, i + 100) });
}
