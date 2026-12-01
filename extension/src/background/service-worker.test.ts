import { beforeAll, beforeEach, afterAll, it, expect, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../types';
const extensionId = 'a'.repeat(32),
  options = `chrome-extension://${extensionId}/src/options/options.html`;
const local: Record<string, unknown> = {},
  session: Record<string, unknown> = {};
const area = (data: Record<string, unknown>) => ({
  get: vi.fn(async (keys: string | string[]) =>
    Object.fromEntries(
      (Array.isArray(keys) ? keys : [keys]).map((k) => [k, structuredClone(data[k])]),
    ),
  ),
  set: vi.fn(async (value: Record<string, unknown>) => {
    Object.assign(data, structuredClone(value));
  }),
  remove: vi.fn(async (key: string) => {
    delete data[key];
  }),
  setAccessLevel: vi.fn(),
});
let listener: (
  message: unknown,
  sender: chrome.runtime.MessageSender,
  respond: (value: any) => void,
) => boolean;
const mockChrome = {
  storage: { local: area(local), session: area(session), sync: area({}) },
  runtime: {
    id: extensionId,
    getURL: (path: string) => `chrome-extension://${extensionId}/${path}`,
    setUninstallURL: vi.fn(),
    onMessage: {
      addListener: (fn: typeof listener) => {
        listener = fn;
      },
    },
    onInstalled: { addListener: vi.fn() },
    onStartup: { addListener: vi.fn() },
  },
  alarms: { create: vi.fn(), onAlarm: { addListener: vi.fn() } },
  scripting: { executeScript: vi.fn() },
  identity: { getAuthToken: vi.fn() },
};
const optionSender = { id: extensionId, url: options };
function send(
  type: string,
  data: Record<string, unknown> = {},
  sender: chrome.runtime.MessageSender = optionSender,
): Promise<any> {
  return new Promise((resolve) => listener({ type, ...data }, sender, resolve));
}
beforeAll(async () => {
  vi.stubGlobal('chrome', mockChrome);
  await import('./service-worker');
});
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  for (const data of [local, session]) for (const key of Object.keys(data)) delete data[key];
  local.settings = structuredClone(DEFAULT_SETTINGS);
});
it('rejects privileged requests originating from a website', async () => {
  const response = await send(
    'SET_PIN',
    { pin: '1234' },
    {
      id: extensionId,
      url: 'https://youtube.com',
      tab: { id: 1, url: 'https://youtube.com' } as chrome.tabs.Tab,
      frameId: 0,
    },
  );
  expect(response.error).toBeTruthy();
  expect((local.settings as typeof DEFAULT_SETTINGS).pinHash).toBe('');
});
it('requires an unlock session before changing settings', async () => {
  expect(
    (await send('SAVE_SETTINGS', { sites: [], apiBaseUrl: 'https://api.test' })).error,
  ).toContain('Unlock');
});
it('sets, locks and verifies a PIN without exposing secrets publicly', async () => {
  expect(await send('SET_PIN', { pin: '1234' })).toEqual({ ok: true });
  await send('LOCK');
  expect(await send('VERIFY_PIN', { pin: '1234' })).toEqual({ valid: true });
  const response = await send('GET_SETTINGS');
  expect(response).not.toHaveProperty('pinHash');
  expect(response).not.toHaveProperty('deviceToken');
});
it('rate-limits incorrect PIN attempts', async () => {
  await send('SET_PIN', { pin: '1234' });
  await send('LOCK');
  expect(await send('VERIFY_PIN', { pin: '0000' })).toEqual({ valid: false });
  expect((await send('VERIFY_PIN', { pin: '0000' })).error).toContain('Wait');
});
it('accounts against the sender domain and deduplicates simultaneous tabs', async () => {
  local.settings = { ...DEFAULT_SETTINGS, sites: [{ domain: 'youtube.com', dailyMinutes: 30 }] };
  const now = Date.now(),
    data = { domain: 'fake.com', intervals: [[now - 3000, now - 1000]] };
  for (const id of [1, 2])
    await send('USAGE_UPDATE', data, {
      id: extensionId,
      url: 'https://www.youtube.com/watch',
      tab: { id, url: 'https://www.youtube.com/watch' } as chrome.tabs.Tab,
      frameId: 0,
    });
  expect(local.usage).toEqual([
    { domain: 'youtube.com', date: expect.any(String), minutes: 2000 / 60000 },
  ]);
});
it('lets a PIN-unlocked parent disconnect revoked credentials and pair again', async () => {
  await send('SET_PIN', { pin: '1234' });
  local.settings = {
    ...(local.settings as object),
    deviceId: 'device',
    deviceToken: 'secret',
    parentEmail: 'parent@example.com',
  };
  local.uninstallToken = 'uninstall';
  expect(await send('UNPAIR')).toEqual({ ok: true });
  expect(local.settings).toMatchObject({ deviceId: '', deviceToken: '', parentEmail: '' });
  expect(local).not.toHaveProperty('uninstallToken');
  expect(mockChrome.runtime.setUninstallURL).toHaveBeenCalledWith('');
});
it('reports each usage threshold once per site per day', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 21, 12));
  try {
    local.settings = {
      ...DEFAULT_SETTINGS,
      sites: [{ domain: 'youtube.com', dailyMinutes: 0.05 }],
    };
    const now = Date.now(),
      sender: chrome.runtime.MessageSender = {
        id: extensionId,
        url: 'https://www.youtube.com/watch',
        tab: { id: 1, url: 'https://www.youtube.com/watch' } as chrome.tabs.Tab,
        frameId: 0,
      };
    const update = (from: number, to: number) =>
      send('USAGE_UPDATE', { intervals: [[now - from, now - to]] }, sender);
    const milestones = [];
    for (const response of [
      await update(3000, 1000),
      await update(1000, 500),
      await update(500, 100),
      await update(100, 0),
    ])
      if (response.milestone) milestones.push(response.milestone.threshold);
    expect(milestones).toEqual([50, 75, 90]);
    expect(local.milestones).toEqual({ 'youtube.com:2026-11-21': [50, 75, 90] });
  } finally {
    vi.useRealTimers();
  }
});
