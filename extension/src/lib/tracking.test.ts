import { it, expect } from 'vitest';
import { shouldTrack, allowedMinutes, highestNewThreshold } from './tracking';
it('counts visible browsing without media', () => expect(shouldTrack(true, [], false)).toBe(true));
it('counts background playback', () => expect(shouldTrack(false, [true], false)).toBe(true));
it('pauses paused media even in foreground', () =>
  expect(shouldTrack(true, [false], false)).toBe(false));
it('pauses hidden browsing', () => expect(shouldTrack(false, [], false)).toBe(false));
it('does not count blocked time', () => expect(shouldTrack(true, [true], true)).toBe(false));
it('adds only matching same-day overrides', () =>
  expect(
    allowedMinutes(10, 'a.com', '2026-01-01', [
      { domain: 'a.com', date: '2026-01-01', extraMinutes: 5 },
      { domain: 'a.com', date: '2025-01-01', extraMinutes: 50 },
    ]),
  ).toBe(15));
it('returns the highest newly crossed usage threshold', () => {
  expect(highestNewThreshold(14.9, 30, [])).toBe(null);
  expect(highestNewThreshold(15, 30, [])).toBe(50);
  expect(highestNewThreshold(23, 30, [50])).toBe(75);
  expect(highestNewThreshold(28, 30, [50, 75])).toBe(90);
  expect(highestNewThreshold(28, 30, [50, 75, 90])).toBe(null);
});
it('does not report thresholds without an allowance', () =>
  expect(highestNewThreshold(10, 0, [])).toBe(null));
