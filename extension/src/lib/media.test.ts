// @vitest-environment jsdom
import { it, expect, afterEach } from 'vitest';
import { inspectMedia } from './media';
afterEach(() => {
  document.body.replaceChildren();
  Object.defineProperty(navigator, 'mediaSession', { value: undefined, configurable: true });
});
it('reads YouTube custom player state', () => {
  const player = document.createElement('div');
  player.id = 'movie_player';
  Object.assign(player, { getPlayerState: () => 1 });
  document.body.append(player);
  expect(inspectMedia()).toEqual([true]);
  Object.assign(player, { getPlayerState: () => 2 });
  expect(inspectMedia()).toEqual([false]);
});
it('falls back to main-world media session', () => {
  Object.defineProperty(navigator, 'mediaSession', {
    value: { playbackState: 'playing' },
    configurable: true,
  });
  expect(inspectMedia()).toEqual([true]);
  Object.defineProperty(navigator, 'mediaSession', {
    value: { playbackState: 'paused' },
    configurable: true,
  });
  expect(inspectMedia()).toEqual([false]);
});
it('does not invent media when no player exists', () => expect(inspectMedia()).toEqual([]));
it('contains broken third-party player methods', () => {
  const player = document.createElement('div');
  player.id = 'movie_player';
  Object.assign(player, {
    getPlayerState: () => {
      throw new Error('broken');
    },
  });
  document.body.append(player);
  expect(inspectMedia()).toEqual([]);
});
