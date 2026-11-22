import { it, expect } from 'vitest';
import { shouldTrack, allowedMinutes } from './tracking';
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
