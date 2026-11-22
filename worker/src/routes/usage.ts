import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { auth, requireParent, requireDevice, authorizeDevice } from '../middleware/auth';
import { domainSchema, dateSchema, queryDate } from '../lib';
const routes = new Hono<AppEnv>();
routes.use('*', auth);
const recordSchema = z.object({
  domain: domainSchema,
  date: dateSchema,
  minutes: z.number().finite().min(0).max(1440),
});
function statement(db: D1Database, id: string, record: z.infer<typeof recordSchema>) {
  return db
    .prepare(
      "INSERT INTO usage_records(id,device_id,domain,date,minutes) VALUES(?,?,?,?,?) ON CONFLICT(device_id,domain,date) DO UPDATE SET minutes=MAX(usage_records.minutes,excluded.minutes),updated_at=datetime('now')",
    )
    .bind(crypto.randomUUID(), id, record.domain, record.date, record.minutes);
}
routes.post('/', requireDevice, async (c) => {
  const record = recordSchema.parse(await c.req.json());
  await statement(c.env.DB, c.get('device').id, record).run();
  return c.json({ ok: true });
});
routes.post('/batch', requireDevice, async (c) => {
  const { records } = z
    .object({ records: z.array(recordSchema).min(1).max(100) })
    .parse(await c.req.json());
  await c.env.DB.batch(records.map((record) => statement(c.env.DB, c.get('device').id, record)));
  return c.json({ ok: true });
});
routes.get('/:deviceId', requireParent, async (c) => {
  const id = c.req.param('deviceId');
  await authorizeDevice(c, id);
  const date = queryDate(c.req.query('date'));
  const result = await c.env.DB.prepare(
    'SELECT domain,date,minutes FROM usage_records WHERE device_id=? AND date=? ORDER BY domain',
  )
    .bind(id, date)
    .all();
  return c.json({ date, records: result.results });
});
export default routes;
