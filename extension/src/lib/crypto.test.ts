import { describe, it, expect } from 'vitest';
import { generateSalt, hashPin, verifyPin } from './crypto';
describe('PIN hashing', () => {
  it('generates a random 16 byte hex salt', () => {
    const salt = generateSalt();
    expect(salt).toMatch(/^[a-f0-9]{32}$/);
    expect(generateSalt()).not.toBe(salt);
  });
  it('is deterministic', async () => {
    expect(await hashPin('1234', 'salt')).toBe(await hashPin('1234', 'salt'));
  });
  it('distinguishes PINs', async () => {
    expect(await hashPin('1234', 'salt')).not.toBe(await hashPin('5678', 'salt'));
  });
  it('verifies the correct PIN', async () => {
    expect(await verifyPin('1234', 'salt', await hashPin('1234', 'salt'))).toBe(true);
  });
  it('rejects the wrong PIN', async () => {
    expect(await verifyPin('0000', 'salt', await hashPin('1234', 'salt'))).toBe(false);
  });
});
