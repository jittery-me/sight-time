import { beforeAll, afterAll, beforeEach, afterEach, it, expect, vi } from 'vitest';
import { setup, googleMock } from './harness';
import { verifyGoogleToken, tokenHash } from '../middleware/auth';
let h: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  h = await setup();
});
afterAll(async () => {
  await h.mf.dispose();
});
beforeEach(googleMock);
afterEach(() => vi.unstubAllGlobals());
it('rejects wrong OAuth audience', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        aud: 'attacker',
        sub: 'id',
        email: 'a@b.com',
        email_verified: true,
        expires_in: 3600,
      }),
    ),
  );
  await expect(verifyGoogleToken('token', h.env)).rejects.toThrow();
});
it('rejects expired OAuth tokens', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        aud: 'web-client',
        sub: 'id',
        email: 'a@b.com',
        email_verified: true,
        expires_in: 0,
      }),
    ),
  );
  await expect(verifyGoogleToken('token', h.env)).rejects.toThrow();
});
it('rejects unverified emails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        aud: 'web-client',
        sub: 'id',
        email: 'a@b.com',
        email_verified: false,
        expires_in: 3600,
      }),
    ),
  );
  await expect(verifyGoogleToken('token', h.env)).rejects.toThrow();
});
it('exchanges Google identity for a parent account without creating a device', async () => {
  const r = await h.request('/api/auth/google', 'POST', { token: 'parent-google' });
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ email: 'parent@example.com' });
  expect((await h.db.prepare('SELECT * FROM devices').all()).results).toHaveLength(0);
  const me = await h.request('/api/auth/me', 'GET', undefined, 'parent-google');
  expect(me.status).toBe(200);
});
it('authenticates hashed device tokens and rejects bad tokens without Google fallback', async () => {
  await h.db
    .prepare(
      "INSERT OR IGNORE INTO parents(id,google_id,email) VALUES('p','device-parent','p@example.com')",
    )
    .run();
  await h.db
    .prepare(
      "INSERT INTO devices(id,parent_id,name,device_token,paired_at) VALUES('d','p','Chromebook',?,datetime('now'))",
    )
    .bind(await tokenHash('stl_device'))
    .run();
  expect((await h.request('/api/auth/me', 'GET', undefined, 'stl_device')).status).toBe(200);
  expect((await h.request('/api/auth/me', 'GET', undefined, 'stl_invalid')).status).toBe(401);
});
