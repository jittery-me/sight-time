import { it, expect } from 'vitest';
import { accountIntervals } from './accounting';
it('counts overlapping tabs only once', () => {
  const first = accountIntervals([], [[1000, 5000]], 5000);
  const second = accountIntervals(first.intervals, [[3000, 8000]], 8000);
  expect(first.addedMs + second.addedMs).toBe(7000);
});
it('deduplicates retries', () =>
  expect(accountIntervals([[1000, 5000]], [[1000, 5000]], 5000).addedMs).toBe(0));
it('rejects future or excessive intervals', () => {
  expect(
    accountIntervals(
      [],
      [
        [0, 100000],
        [10000, 20000],
      ],
      10000,
    ).addedMs,
  ).toBe(0);
});
it('counts disjoint intervals', () =>
  expect(
    accountIntervals(
      [],
      [
        [1000, 2000],
        [4000, 5000],
      ],
      5000,
    ).addedMs,
  ).toBe(2000));
