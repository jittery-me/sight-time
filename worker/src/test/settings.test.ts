import { beforeAll, afterAll, beforeEach, afterEach, it, expect, vi } from 'vitest';
import { setup, googleMock } from './harness';
let h: Awaited<ReturnType<typeof setup>>, id: string, token: string;
beforeAll(async () => {
  h = await setup();
});
afterAll(async () => {
  await h.mf.dispose();
});
beforeEach(async () => {
  googleMock();
  await h.db.prepare('DELETE FROM parents').run();
  for (const token of ['parent-google', 'other-google'])
    await h.request('/api/auth/google', 'POST', { token });
  const { code } = (await (
    await h.request('/api/devices/pair-code', 'POST', {}, 'parent-google')
  ).json()) as { code: string };
  const pair = (await (
    await h.request('/api/devices/pair', 'POST', { code, name: 'Laptop' })
  ).json()) as { deviceId: string; deviceToken: string };
  id = pair.deviceId;
  token = pair.deviceToken;
});
afterEach(() => vi.unstubAllGlobals());
it('replaces site rules atomically and returns them to the device', async () => {
  expect(
    (
      await h.request(
        `/api/settings/${id}`,
        'PUT',
        {
          sites: [
            { domain: 'youtube.com', dailyMinutes: 30 },
            { domain: 'example.com', dailyMinutes: 10 },
          ],
        },
        'parent-google',
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await h.request(
        `/api/settings/${id}`,
        'PUT',
        { sites: [{ domain: 'youtube.com', dailyMinutes: 15 }] },
        'parent-google',
      )
    ).status,
  ).toBe(200);
  const r = await h.request(`/api/settings/${id}`, 'GET', undefined, token);
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ sites: [{ domain: 'youtube.com', dailyMinutes: 15 }] });
});
it('prevents cross-parent reads/writes and device writes', async () => {
  expect((await h.request(`/api/settings/${id}`, 'GET', undefined, 'other-google')).status).toBe(
    404,
  );
  expect(
    (await h.request(`/api/settings/${id}`, 'PUT', { sites: [] }, 'other-google')).status,
  ).toBe(404);
  expect((await h.request(`/api/settings/${id}`, 'PUT', { sites: [] }, token)).status).toBe(403);
});
it('rejects invalid and duplicate rules', async () => {
  for (const sites of [
    [{ domain: 'bad host', dailyMinutes: 30 }],
    [{ domain: 'x.com', dailyMinutes: -1 }],
    [
      { domain: 'x.com', dailyMinutes: 30 },
      { domain: 'x.com', dailyMinutes: 10 },
    ],
  ])
    expect((await h.request(`/api/settings/${id}`, 'PUT', { sites }, 'parent-google')).status).toBe(
      400,
    );
});

it('distinguishes a device settings check from a completed sync, including idle devices', async () => {
  async function status() {
    const response = await h.request('/api/devices', 'GET', undefined, 'parent-google');
    return ((await response.json()) as { devices: unknown[] }).devices[0];
  }
  await h.request(`/api/settings/${id}`, 'GET', undefined, 'parent-google');
  expect(await status()).toMatchObject({ settingsCheckedAt: null, lastSyncedAt: null });
  await h.request(`/api/settings/${id}`, 'GET', undefined, token);
  expect(await status()).toMatchObject({
    settingsCheckedAt: expect.any(Number),
    lastSyncedAt: null,
  });
  expect((await h.request('/api/devices/sync-complete', 'POST', {}, 'parent-google')).status).toBe(
    403,
  );
  expect((await h.request('/api/devices/sync-complete', 'POST', {}, token)).status).toBe(200);
  expect(await status()).toMatchObject({ lastSyncedAt: expect.any(Number) });
});
