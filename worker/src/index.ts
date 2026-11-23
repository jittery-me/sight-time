import { Hono } from 'hono';
import type { Context } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { bodyLimit } from 'hono/body-limit';
import { html } from 'hono/html';
import type { AppEnv } from './types';
import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import authRoutes from './routes/auth';
import devicesRoutes from './routes/devices';
import settingsRoutes from './routes/settings';
import usageRoutes from './routes/usage';
import overridesRoutes from './routes/overrides';
import { tokenHash } from './middleware/auth';
const app = new Hono<AppEnv>();
app.use('*', secureHeaders());
app.use(
  '/api/*',
  cors({
    origin: (origin, c) =>
      origin === c.env.APP_ORIGIN || /^chrome-extension:\/\/[a-p]{32}$/.test(origin) ? origin : '',
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(
  '/api/*',
  bodyLimit({ maxSize: 128 * 1024, onError: (c) => c.json({ error: 'Request too large' }, 413) }),
);
app.use('/api/*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  await next();
});
app.route('/api/auth', authRoutes);
app.route('/api/devices', devicesRoutes);
app.route('/api/settings', settingsRoutes);
app.route('/api/usage', usageRoutes);
app.route('/api/overrides', overridesRoutes);
app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));
async function servePrivacyPolicy(c: Context<AppEnv>) {
  const asset = await c.env.ASSETS.fetch('https://assets.local/privacy');
  const contactMarker = '<!-- privacy-contact -->';
  const policy = await asset.text();
  if (!asset.ok || !policy.includes(contactMarker)) {
    return c.text('The privacy policy is temporarily unavailable.', 503);
  }

  const operator = c.env.PRIVACY_OPERATOR_NAME?.trim();
  const email = c.env.PRIVACY_SUPPORT_EMAIL?.trim();
  const contact =
    operator && email
      ? html`<p>
          ${operator} operates this deployment of Sight Time. Send questions and deletion requests
          to ${email}.
        </p>`
      : '<p>For privacy questions and deletion requests, contact the person who set up this deployment.</p>';

  c.header('Cache-Control', 'no-store');
  return c.html(policy.replace(contactMarker, () => contact.toString()));
}
app.get('/privacy', servePrivacyPolicy);
app.get('/privacy.html', servePrivacyPolicy);
app.get('/uninstall', async (c) => {
  const device = c.req.query('device'),
    token = c.req.query('token');
  c.header('Cache-Control', 'no-store');
  c.header('Referrer-Policy', 'no-referrer');
  if (!device || !token || token.length > 256) return c.text('Invalid uninstall link', 400);
  const result = await c.env.DB.prepare(
    "UPDATE devices SET uninstalled_at=datetime('now'),uninstall_token=NULL WHERE id=? AND uninstall_token=?",
  )
    .bind(device, await tokenHash(token))
    .run();
  if (!result.meta.changes) return c.text('Invalid uninstall link', 400);
  return c.text('Sight Time has been removed. Your parent dashboard has been notified.');
});
app.get('*', (c) => c.env.ASSETS.fetch(c.req.raw));
app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  if (error instanceof ZodError || error instanceof SyntaxError)
    return c.json(
      { error: 'Invalid request', details: error instanceof ZodError ? error.issues : undefined },
      400,
    );
  console.error(error.message);
  return c.json({ error: 'Internal server error' }, 500);
});
export default app;
