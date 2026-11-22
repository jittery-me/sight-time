import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  todayKey,
  getUsageForDomain,
  getSettings,
  saveSettings,
  getUsage,
  saveUsage,
} from './storage';
import { DEFAULT_SETTINGS } from '../types';
describe('usage helpers', () => {
  it('uses a local YYYY-MM-DD day', () => {
    expect(todayKey(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
  it('returns zero for empty records', () =>
    expect(getUsageForDomain([], 'youtube.com', '2026-01-01')).toBe(0));
  it('returns saved minutes', () =>
    expect(
      getUsageForDomain(
        [{ domain: 'youtube.com', date: '2026-01-01', minutes: 12 }],
        'youtube.com',
        '2026-01-01',
      ),
    ).toBe(12));
  it('does not include other dates', () =>
    expect(
      getUsageForDomain(
        [{ domain: 'youtube.com', date: '2025-12-31', minutes: 12 }],
        'youtube.com',
        '2026-01-01',
      ),
    ).toBe(0));
});
describe('storage areas', () => {
  const localGet = vi.fn();
  beforeEach(() =>
    vi.stubGlobal('chrome', {
      storage: {
        local: { get: localGet.mockReset().mockResolvedValue({}), set: vi.fn() },
        sync: { get: vi.fn().mockResolvedValue({}), set: vi.fn() },
      },
    }),
  );
  it('keeps credentials and PINs local, never in sync', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, deviceToken: 'secret' });
    expect(chrome.storage.local.set).toHaveBeenCalled();
    expect(chrome.storage.sync.set).not.toHaveBeenCalled();
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  });
  it('loads and saves usage locally', async () => {
    expect(await getUsage()).toEqual([]);
    await saveUsage([]);
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ usage: [] });
  });

  it('prunes persisted usage older than thirty local calendar days on read', async () => {
    const records = [
      { domain: 'x.com', date: '2000-01-01', minutes: 10 },
      { domain: 'x.com', date: todayKey(), minutes: 5 },
    ];
    localGet.mockResolvedValueOnce({ usage: records });
    expect(await getUsage()).toEqual([records[1]]);
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ usage: [records[1]] });
  });
});
