import { beforeAll, afterAll, beforeEach, afterEach, it, expect, vi } from 'vitest';
import { setup, googleMock } from './harness';
let h: Awaited<ReturnType<typeof setup>>, id: string, token: string, uninstall: string;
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
  const p = (await (
    await h.request('/api/devices/pair', 'POST', { code, name: 'Laptop' })
  ).json()) as { deviceId: string; deviceToken: string; uninstallToken: string };
  id = p.deviceId;
  token = p.deviceToken;
  uninstall = p.uninstallToken;
  await h.request(
    `/api/settings/${id}`,
    'PUT',
    { sites: [{ domain: 'youtube.com', dailyMinutes: 30 }] },
    'parent-google',
  );
});
afterEach(() => vi.unstubAllGlobals());
it('grants extra time for the requested local day', async () => {
  const date = '2026-11-21';
  expect(
    (
      await h.request(
        '/api/overrides',
        'POST',
        { deviceId: id, domain: 'youtube.com', date, extraMinutes: 15 },
        'parent-google',
      )
    ).status,
  ).toBe(201);
  const result = await (
    await h.request(`/api/overrides/${id}?date=${date}`, 'GET', undefined, token)
  ).json();
  expect(result).toMatchObject({ overrides: [{ domain: 'youtube.com', date, extraMinutes: 15 }] });
  expect(
    await (await h.request(`/api/overrides/${id}?date=2026-11-22`, 'GET', undefined, token)).json(),
  ).toMatchObject({ overrides: [] });
});
it('denies child grants and cross-parent overrides', async () => {
  const body = { deviceId: id, domain: 'youtube.com', extraMinutes: 15 };
  expect((await h.request('/api/overrides', 'POST', body, token)).status).toBe(403);
  expect((await h.request('/api/overrides', 'POST', body, 'other-google')).status).toBe(404);
  expect((await h.request(`/api/overrides/${id}`, 'GET', undefined, 'other-google')).status).toBe(
    404,
  );
});
it('records uninstall alerts only with a purpose-specific credential', async () => {
  expect((await h.request(`/uninstall?device=${id}&token=${token}`)).status).toBe(400);
  expect((await h.request(`/uninstall?device=${id}&token=${uninstall}`)).status).toBe(200);
  const list = (await (
    await h.request('/api/devices', 'GET', undefined, 'parent-google')
  ).json()) as { devices: { uninstalledAt: string }[] };
  expect(list.devices[0].uninstalledAt).toBeTruthy();
  expect((await h.request('/api/auth/me', 'GET', undefined, token)).status).toBe(401);
});
