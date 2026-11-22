import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv, Device, Env, GoogleUser, Parent } from '../types';
export async function tokenHash(token: string): Promise<string> {
  const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(result), (b) => b.toString(16).padStart(2, '0')).join('');
}
export function randomToken(): string {
  return `stl_${crypto.randomUUID().replaceAll('-', '')}${crypto.randomUUID().replaceAll('-', '')}`;
}
export async function verifyGoogleToken(token: string, env: Env): Promise<GoogleUser> {
  const isIdToken = token.split('.').length === 3;
  const url = new URL('https://oauth2.googleapis.com/tokeninfo');
  url.searchParams.set(isIdToken ? 'id_token' : 'access_token', token);
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new HTTPException(401, { message: 'Invalid Google token' });
  const data = (await response.json()) as Record<string, unknown>;
  const audiences = [env.GOOGLE_CLIENT_ID, env.GOOGLE_EXTENSION_CLIENT_ID].filter(
    (v) => v && !v.startsWith('CONFIGURE_'),
  );
  const expires = isIdToken ? Number(data.exp) * 1000 - Date.now() : Number(data.expires_in) * 1000;
  if (
    !audiences.includes(String(data.aud)) ||
    !(expires > 0) ||
    typeof data.sub !== 'string' ||
    typeof data.email !== 'string' ||
    ![true, 'true'].includes(data.email_verified as boolean | string) ||
    (isIdToken &&
      !['accounts.google.com', 'https://accounts.google.com'].includes(String(data.iss)))
  )
    throw new HTTPException(401, { message: 'Invalid Google identity, audience, or expiry' });
  return {
    sub: data.sub,
    email: data.email,
    name: typeof data.name === 'string' ? data.name : data.email.split('@')[0],
  };
}
export const auth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header('Authorization');
  if (!header?.startsWith('Bearer ') || header.length > 8192)
    throw new HTTPException(401, { message: 'Authentication required' });
  const token = header.slice(7);
  const device = await c.env.DB.prepare(
    'SELECT * FROM devices WHERE device_token=? AND paired_at IS NOT NULL AND uninstalled_at IS NULL',
  )
    .bind(await tokenHash(token))
    .first<Device>();
  if (device) {
    c.set('device', device);
    c.set('authType', 'device');
  } else {
    if (token.startsWith('stl_')) throw new HTTPException(401, { message: 'Invalid device token' });
    let user: GoogleUser;
    try {
      user = await verifyGoogleToken(token, c.env);
    } catch {
      throw new HTTPException(401, { message: 'Google sign-in expired or invalid' });
    }
    c.set('googleUser', user);
    c.set('authType', 'google');
    const parent = await c.env.DB.prepare('SELECT * FROM parents WHERE google_id=?')
      .bind(user.sub)
      .first<Parent>();
    if (parent) c.set('parent', parent);
  }
  await next();
});
export const requireDevice = createMiddleware<AppEnv>(async (c, next) => {
  if (c.get('authType') !== 'device')
    throw new HTTPException(403, { message: 'Device authentication required' });
  await next();
});
export const requireParent = createMiddleware<AppEnv>(async (c, next) => {
  if (c.get('authType') !== 'google' || !c.get('parent'))
    throw new HTTPException(403, { message: 'Parent sign-in required' });
  await next();
});
export async function authorizeDevice(
  c: import('hono').Context<AppEnv>,
  id: string,
): Promise<Device> {
  const device = await c.env.DB.prepare('SELECT * FROM devices WHERE id=?')
    .bind(id)
    .first<Device>();
  if (
    !device ||
    (c.get('authType') === 'device'
      ? c.get('device').id !== id
      : device.parent_id !== c.get('parent')?.id)
  )
    throw new HTTPException(404, { message: 'Device not found' });
  return device;
}
