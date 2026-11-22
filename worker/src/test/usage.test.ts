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
  const p = (await (
    await h.request('/api/devices/pair', 'POST', { code, name: 'Laptop' })
  ).json()) as { deviceId: string; deviceToken: string };
  id = p.deviceId;
  token = p.deviceToken;
});
afterEach(() => vi.unstubAllGlobals());
it('upserts usage monotonically and accepts batches', async () => {
  for (const minutes of [12, 5, 12])
    expect(
      (
        await h.request(
          '/api/usage',
          'POST',
          { domain: 'youtube.com', date: '2026-11-20', minutes },
          token,
        )
      ).status,
    ).toBe(200);
  expect(
    (
      await h.request(
        '/api/usage/batch',
        'POST',
        {
          records: [
            { domain: 'youtube.com', date: '2026-11-20', minutes: 20 },
            { domain: 'x.com', date: '2026-11-20', minutes: 2 },
          ],
        },
        token,
      )
    ).status,
  ).toBe(200);
  const data = (await (
    await h.request(`/api/usage/${id}?date=2026-11-20`, 'GET', undefined, 'parent-google')
  ).json()) as { records: { domain: string; minutes: number }[] };
  expect(data.records.find((r) => r.domain === 'youtube.com')?.minutes).toBe(20);
});
it('isolates usage writes and reads', async () => {
  expect(
    (
      await h.request(
        '/api/usage',
        'POST',
        { domain: 'x.com', date: '2026-11-20', minutes: 5 },
        'parent-google',
      )
    ).status,
  ).toBe(403);
  expect((await h.request(`/api/usage/${id}`, 'GET', undefined, 'other-google')).status).toBe(404);
});
it('validates dates and rejects negative minutes', async () => {
  for (const record of [
    { domain: 'x.com', date: '2026-02-30', minutes: 1 },
    { domain: 'x.com', date: '2026-11-20', minutes: -1 },
  ])
    expect((await h.request('/api/usage', 'POST', record, token)).status).toBe(400);
});
