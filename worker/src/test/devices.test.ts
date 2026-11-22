import { beforeAll, afterAll, beforeEach, afterEach, it, expect, vi } from 'vitest';
import { setup, googleMock } from './harness';
let h: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  h = await setup();
});
afterAll(async () => {
  await h.mf.dispose();
});
beforeEach(async () => {
  googleMock();
  await h.db.prepare('DELETE FROM parents').run();
  await h.request('/api/auth/google', 'POST', { token: 'parent-google' });
  await h.request('/api/auth/google', 'POST', { token: 'other-google' });
});
afterEach(() => vi.unstubAllGlobals());
it('requires parent auth to generate codes', async () =>
  expect((await h.request('/api/devices/pair-code', 'POST', {})).status).toBe(401));
it('pairs once and keeps credentials out of device lists', async () => {
  const r = await h.request('/api/devices/pair-code', 'POST', {}, 'parent-google');
  expect(r.status).toBe(201);
  const { code } = (await r.json()) as { code: string };
  expect(code).toMatch(/^[A-Z2-9]{6}$/);
  const paired = await h.request('/api/devices/pair', 'POST', { code, name: 'Kid laptop' });
  expect(paired.status).toBe(200);
  const credentials = (await paired.json()) as {
    deviceId: string;
    deviceToken: string;
    uninstallToken: string;
  };
  expect(credentials.deviceToken).toMatch(/^stl_/);
  expect((await h.request('/api/devices/pair', 'POST', { code, name: 'Again' })).status).toBe(400);
  const list = (await (
    await h.request('/api/devices', 'GET', undefined, 'parent-google')
  ).json()) as { devices: unknown[] };
  expect(list.devices).toHaveLength(1);
  expect(JSON.stringify(list)).not.toContain(credentials.deviceToken);
  expect(JSON.stringify(list)).not.toContain(credentials.uninstallToken);
  expect(
    (await h.request(`/api/devices/${credentials.deviceId}`, 'DELETE', undefined, 'other-google'))
      .status,
  ).toBe(404);
  expect(
    (await h.request(`/api/devices/${credentials.deviceId}`, 'DELETE', undefined, 'parent-google'))
      .status,
  ).toBe(200);
  expect((await h.request('/api/auth/me', 'GET', undefined, credentials.deviceToken)).status).toBe(
    401,
  );
});
it('rejects expired pairing codes', async () => {
  const { code } = (await (
    await h.request('/api/devices/pair-code', 'POST', {}, 'parent-google')
  ).json()) as { code: string };
  await h.db.prepare('UPDATE devices SET pairing_expires_at=0').run();
  expect((await h.request('/api/devices/pair', 'POST', { code, name: 'Laptop' })).status).toBe(400);
});
