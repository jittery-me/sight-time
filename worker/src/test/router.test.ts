import { it, expect } from 'vitest';
import app from '../index';
import type { Env } from '../types';

it('rejects unauthenticated API requests', async () => {
  const response = await app.fetch(new Request('https://app.test/api/auth/me'), {} as never);
  expect(response.status).toBe(401);
});

const policyAssets: Fetcher = {
  fetch: async () => new Response('<h1>Sight Time privacy policy</h1><!-- privacy-contact -->'),
  connect: () => {
    throw new Error('Unexpected socket connection');
  },
};

it.each(['/privacy.html', '/privacy'])(
  'serves the configured public privacy contact at %s',
  async (path) => {
    const env = {
      ASSETS: policyAssets,
      PRIVACY_OPERATOR_NAME: 'Family & Friends <example>',
      PRIVACY_SUPPORT_EMAIL: 'privacy@example.com',
    } as Env;

    const response = await app.request(path, {}, env);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('text/html');
    const body = await response.text();
    expect(body).toContain('Family &amp; Friends &lt;example&gt;');
    expect(body).toContain('privacy@example.com');
    expect(body).not.toContain('<!-- privacy-contact -->');
  },
);

it('serves the privacy policy with fallback contact instructions when settings are missing', async () => {
  const response = await app.request('/privacy.html', {}, { ASSETS: policyAssets } as Env);
  expect(response.status).toBe(200);
  expect(await response.text()).toContain('contact the person who set up this deployment');
});
