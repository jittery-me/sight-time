import type { Override } from '../types';
export function shouldTrack(visible: boolean, mediaPlaying: boolean[], blocked: boolean): boolean {
  return !blocked && (mediaPlaying.length ? mediaPlaying.some(Boolean) : visible);
}
export function allowedMinutes(
  base: number,
  domain: string,
  date: string,
  overrides: Override[],
): number {
  return (
    base +
    overrides
      .filter((o) => o.domain === domain && o.date === date)
      .reduce((n, o) => n + o.extraMinutes, 0)
  );
}
