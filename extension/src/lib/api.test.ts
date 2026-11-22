import { afterEach, it, expect, vi } from 'vitest';
import { fetchSettings, fetchOverrides, reportUsage } from './api';
import { DEFAULT_SETTINGS } from '../types';
const settings = {
  ...DEFAULT_SETTINGS,
  apiBaseUrl: 'https://api.test',
  deviceId: 'device',
  deviceToken: 'secret',
};
afterEach(() => vi.unstubAllGlobals());
it('fetches authenticated rules for the device and local date', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(
      Response.json({ sites: [{ domain: 'x.com', dailyMinutes: 10 }], overrides: [] }),
    );
  vi.stubGlobal('fetch', fetchMock);
  expect((await fetchSettings(settings, '2026-11-21')).sites).toHaveLength(1);
  expect(String(fetchMock.mock.calls[0][0])).toBe(
    'https://api.test/api/settings/device?date=2026-11-21',
  );
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer secret');
});
it('rejects invalid rule payloads', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ sites: [{ domain: 'x.com', dailyMinutes: -1 }], overrides: [] }),
      ),
  );
  await expect(fetchSettings(settings)).rejects.toThrow();
});
it('reports absolute usage totals in batches', async () => {
  const fetchMock = vi.fn().mockImplementation(async () => Response.json({ ok: true }));
  vi.stubGlobal('fetch', fetchMock);
  await reportUsage(
    settings,
    Array.from({ length: 101 }, () => ({ domain: 'x.com', date: '2026-11-21', minutes: 10 })),
  );
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).records).toHaveLength(100);
});
it('reports HTTP failures and preserves offline behavior for callers', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ error: 'Invalid device token' }, { status: 401 })),
  );
  await expect(fetchOverrides(settings)).rejects.toThrow('Invalid device token');
});
it('rejects insecure remote API origins', async () => {
  await expect(fetchSettings({ ...settings, apiBaseUrl: 'http://evil.test' })).rejects.toThrow(
    'HTTPS',
  );
});
