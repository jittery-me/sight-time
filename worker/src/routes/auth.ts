import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Parent } from '../types';
import { auth, verifyGoogleToken } from '../middleware/auth';
const routes = new Hono<AppEnv>();
routes.post('/google', async (c) => {
  const { token } = z.object({ token: z.string().min(1).max(8192) }).parse(await c.req.json());
  const user = await verifyGoogleToken(token, c.env);
  await c.env.DB.prepare(
    'INSERT INTO parents (id,google_id,email,name) VALUES (?,?,?,?) ON CONFLICT(google_id) DO UPDATE SET email=excluded.email,name=excluded.name',
  )
    .bind(crypto.randomUUID(), user.sub, user.email, user.name)
    .run();
  const parent = await c.env.DB.prepare('SELECT * FROM parents WHERE google_id=?')
    .bind(user.sub)
    .first<Parent>();
  return c.json({ parentId: parent!.id, email: user.email, name: user.name });
});
routes.get('/me', auth, (c) =>
  c.get('authType') === 'device'
    ? c.json({ authType: 'device', deviceId: c.get('device').id, name: c.get('device').name })
    : c.json({
        authType: 'google',
        email: c.get('googleUser').email,
        parentId: c.get('parent')?.id,
      }),
);
export default routes;
