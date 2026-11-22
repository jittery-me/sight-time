import { Miniflare } from 'miniflare';
import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
import app from '../index';
import type { Env } from '../types';
export async function setup() {
  const mf = new Miniflare({
    modules: true,
    script: 'export default {fetch(){return new Response("ok")}}',
    d1Databases: ['DB'],
    compatibilityDate: '2026-07-01',
  });
  const db = (await mf.getD1Database('DB')) as unknown as D1Database;
  for (const sql of readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8')
    .split(';')
    .filter((s) => s.trim()))
    await db.prepare(sql).run();
  const env = {
    DB: db,
    GOOGLE_CLIENT_ID: 'web-client',
    GOOGLE_EXTENSION_CLIENT_ID: 'extension-client',
    APP_ORIGIN: 'https://app.test',
    ASSETS: { fetch: async () => new Response('dashboard') },
  } as unknown as Env;
  return {
    mf,
    db,
    env,
    request: (path: string, method = 'GET', body?: unknown, token?: string) =>
      app.request(
        `https://app.test${path}`,
        {
          method,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        },
        env,
      ),
  };
}
export function googleMock() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL) => {
      const url = String(input);
      const token = new URL(url).searchParams.get('access_token');
      if (url.startsWith('https://oauth2.googleapis.com/tokeninfo'))
        return Response.json({
          aud: 'web-client',
          sub: token === 'other-google' ? 'google-2' : 'google-1',
          email: token === 'other-google' ? 'other@example.com' : 'parent@example.com',
          email_verified: 'true',
          expires_in: '3600',
        });
      throw new Error('Unexpected fetch');
    }),
  );
}
