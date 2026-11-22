import { Hono } from 'hono';
import { z } from 'zod';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from '../types';
import { auth, requireParent, authorizeDevice } from '../middleware/auth';
import { domainSchema, dateSchema, queryDate, getOverrides, today } from '../lib';
const routes = new Hono<AppEnv>();
routes.use('*', auth);
routes.post('/', requireParent, async (c) => {
  const input = z
    .object({
      deviceId: z.string().uuid(),
      domain: domainSchema,
      extraMinutes: z.number().int().min(1).max(1440),
      date: dateSchema.optional(),
    })
    .parse(await c.req.json());
  await authorizeDevice(c, input.deviceId);
  const site = await c.env.DB.prepare('SELECT id FROM site_limits WHERE device_id=? AND domain=?')
    .bind(input.deviceId, input.domain)
    .first();
  if (!site)
    throw new HTTPException(400, { message: 'Configure this site before granting extra time' });
  const id = crypto.randomUUID(),
    date = input.date ?? today();
  await c.env.DB.prepare(
    'INSERT INTO overrides(id,device_id,domain,extra_minutes,date) VALUES(?,?,?,?,?)',
  )
    .bind(id, input.deviceId, input.domain, input.extraMinutes, date)
    .run();
  return c.json({ id, domain: input.domain, date, extraMinutes: input.extraMinutes }, 201);
});
routes.get('/:deviceId', async (c) => {
  const id = c.req.param('deviceId');
  await authorizeDevice(c, id);
  return c.json({ overrides: await getOverrides(c.env.DB, id, queryDate(c.req.query('date'))) });
});
export default routes;
