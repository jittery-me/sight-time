import { Hono } from 'hono';
import { z } from 'zod';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from '../types';
import { auth, requireParent, authorizeDevice } from '../middleware/auth';
import { domainSchema, queryDate, getOverrides } from '../lib';
const routes = new Hono<AppEnv>();
routes.use('*', auth);
routes.get('/:deviceId', async (c) => {
  const id = c.req.param('deviceId');
  await authorizeDevice(c, id);
  const sites = await c.env.DB.prepare(
    'SELECT domain,daily_minutes AS dailyMinutes FROM site_limits WHERE device_id=? ORDER BY domain',
  )
    .bind(id)
    .all();
  const overrides = await getOverrides(c.env.DB, id, queryDate(c.req.query('date')));
  if (c.get('authType') === 'device') {
    await c.env.DB.prepare(
      'INSERT INTO device_sync(device_id,settings_checked_at) VALUES(?,unixepoch()*1000) ON CONFLICT(device_id) DO UPDATE SET settings_checked_at=excluded.settings_checked_at',
    )
      .bind(id)
      .run();
  }
  return c.json({ sites: sites.results, overrides });
});
routes.put('/:deviceId', requireParent, async (c) => {
  const id = c.req.param('deviceId');
  await authorizeDevice(c, id);
  const { sites } = z
    .object({
      sites: z
        .array(z.object({ domain: domainSchema, dailyMinutes: z.number().int().min(1).max(1440) }))
        .max(100),
    })
    .parse(await c.req.json());
  if (new Set(sites.map((s) => s.domain)).size !== sites.length)
    throw new HTTPException(400, { message: 'Duplicate site domain' });
  const statements = [
    c.env.DB.prepare('DELETE FROM site_limits WHERE device_id=?').bind(id),
    ...sites.map((s) =>
      c.env.DB.prepare(
        'INSERT INTO site_limits (id,device_id,domain,daily_minutes) VALUES (?,?,?,?)',
      ).bind(crypto.randomUUID(), id, s.domain, s.dailyMinutes),
    ),
  ];
  await c.env.DB.batch(statements);
  return c.json({ ok: true });
});
export default routes;
