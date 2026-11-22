import { it, expect } from 'vitest';
import app from '../index';
it('rejects unauthenticated API requests', async () => {
  const response = await app.fetch(new Request('https://app.test/api/auth/me'), {} as never);
  expect(response.status).toBe(401);
});
