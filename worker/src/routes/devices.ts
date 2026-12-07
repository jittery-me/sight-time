import { Hono } from 'hono';
import { z } from 'zod';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv, Device } from '../types';
import {
  auth,
  requireDevice,
  requireParent,
  authorizeDevice,
  tokenHash,
  randomToken,
} from '../middleware/auth';
const routes = new Hono<AppEnv>();
routes.post('/pair', async (c) => {
  const { code, name } = z
    .object({ code: z.string().regex(/^[A-Z2-9]{6}$/), name: z.string().trim().min(1).max(80) })
    .parse(await c.req.json());
  const deviceToken = randomToken(),
    uninstallToken = randomToken();
  // Conditional update consumes the code atomically, including under concurrent requests.
  const device = await c.env.DB.prepare(
    "UPDATE devices SET name=CASE WHEN paired_at IS NULL THEN ? ELSE name END,device_token=?,uninstall_token=?,uninstalled_at=NULL,paired_at=COALESCE(paired_at,datetime('now')),pairing_code=NULL,pairing_expires_at=NULL WHERE pairing_code=? AND pairing_expires_at>? RETURNING id,parent_id",
  )
    .bind(name, await tokenHash(deviceToken), await tokenHash(uninstallToken), code, Date.now())
    .first<Device>();
  if (!device) throw new HTTPException(400, { message: 'Pairing code is invalid or expired' });
  const parent = await c.env.DB.prepare('SELECT email FROM parents WHERE id=?')
    .bind(device.parent_id)
    .first<{ email: string }>();
  return c.json({ deviceId: device.id, deviceToken, uninstallToken, email: parent!.email });
});
routes.post('/sync-complete', auth, requireDevice, async (c) => {
  await c.env.DB.prepare(
    'INSERT INTO device_sync(device_id,synced_at) VALUES(?,unixepoch()*1000) ON CONFLICT(device_id) DO UPDATE SET synced_at=excluded.synced_at',
  )
    .bind(c.get('device').id)
    .run();
  return c.json({ ok: true });
});
routes.use('*', auth, requireParent);
routes.post('/pair-code/:id?', async (c) => {
  const parent = c.get('parent');
  const existingId = c.req.param('id');
  if (existingId) {
    const device = await authorizeDevice(c, existingId);
    if (!device.paired_at)
      throw new HTTPException(400, { message: 'Device has not been paired yet' });
  }
  await c.env.DB.prepare('DELETE FROM devices WHERE paired_at IS NULL AND pairing_expires_at<?')
    .bind(Date.now())
    .run();
  const pending = await c.env.DB.prepare(
    'SELECT COUNT(*) AS count FROM devices WHERE parent_id=? AND pairing_expires_at>? AND id!=?',
  )
    .bind(parent.id, Date.now(), existingId ?? '')
    .first<{ count: number }>();
  if ((pending?.count ?? 0) >= 5)
    throw new HTTPException(429, { message: 'Too many pending codes. Wait five minutes.' });
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (n) => alphabet[n % alphabet.length],
  ).join('');
  const id = existingId ?? crypto.randomUUID(),
    expiresAt = Date.now() + 5 * 60000;
  if (existingId) {
    const result = await c.env.DB.prepare(
      'UPDATE devices SET pairing_code=?,pairing_expires_at=? WHERE id=? AND parent_id=? AND paired_at IS NOT NULL',
    )
      .bind(code, expiresAt, id, parent.id)
      .run();
    if (!result.meta.changes) throw new HTTPException(404, { message: 'Device not found' });
  } else
    await c.env.DB.prepare(
      'INSERT INTO devices(id,parent_id,name,pairing_code,pairing_expires_at) VALUES(?,?,?,?,?)',
    )
      .bind(id, parent.id, 'Awaiting pairing', code, expiresAt)
      .run();
  return c.json({ code, expiresAt, deviceId: id }, 201);
});
routes.get('/', async (c) => {
  const result = await c.env.DB.prepare(
    'SELECT id,name,paired_at AS pairedAt,created_at AS createdAt,uninstalled_at AS uninstalledAt,pairing_expires_at AS pairingExpiresAt,settings_checked_at AS settingsCheckedAt,synced_at AS lastSyncedAt FROM devices LEFT JOIN device_sync ON device_sync.device_id=devices.id WHERE parent_id=? AND (paired_at IS NOT NULL OR pairing_expires_at>?) ORDER BY created_at DESC',
  )
    .bind(c.get('parent').id, Date.now())
    .all();
  return c.json({ devices: result.results });
});
routes.delete('/:id', async (c) => {
  await authorizeDevice(c, c.req.param('id'));
  await c.env.DB.prepare('DELETE FROM devices WHERE id=?').bind(c.req.param('id')).run();
  return c.json({ ok: true });
});
export default routes;
