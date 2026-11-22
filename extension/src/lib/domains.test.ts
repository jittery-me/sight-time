import { it, expect } from 'vitest';
import { extractDomain, matchesDomain, findMatchingLimit, normalizeDomain } from './domains';
it('extracts hostname', () =>
  expect(extractDomain('https://youtube.com/watch?v=1')).toBe('youtube.com'));
it('strips www', () => expect(extractDomain('https://www.example.com')).toBe('example.com'));
it('ignores non-http', () => expect(extractDomain('chrome://settings')).toBe(null));
it('ignores invalid URL', () => expect(extractDomain('not url')).toBe(null));
it('matches exactly', () => expect(matchesDomain('youtube.com', 'youtube.com')).toBe(true));
it('matches subdomains', () => expect(matchesDomain('m.youtube.com', 'youtube.com')).toBe(true));
it('rejects suffix trick', () =>
  expect(matchesDomain('notyoutube.com', 'youtube.com')).toBe(false));
it('rejects unrelated domain', () =>
  expect(matchesDomain('example.com', 'youtube.com')).toBe(false));
it('finds most specific limit', () =>
  expect(
    findMatchingLimit('music.youtube.com', [
      { domain: 'youtube.com', dailyMinutes: 30 },
      { domain: 'music.youtube.com', dailyMinutes: 10 },
    ])?.dailyMinutes,
  ).toBe(10));
it('returns undefined without a match', () =>
  expect(findMatchingLimit('example.com', [])).toBeUndefined());
it('normalizes pasted URLs', () =>
  expect(normalizeDomain('https://WWW.Example.com/path')).toBe('example.com'));
it('rejects malformed hostnames', () => {
  expect(normalizeDomain('bad host')).toBe(null);
  expect(normalizeDomain('https://example.com:9000')).toBe('example.com');
});
