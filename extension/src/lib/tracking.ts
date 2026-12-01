import type { Override } from '../types';
export const NOTIFY_THRESHOLDS = [50, 75, 90] as const;
export function shouldTrack(visible: boolean, mediaPlaying: boolean[], blocked: boolean): boolean {
  return !blocked && (mediaPlaying.length ? mediaPlaying.some(Boolean) : visible);
}
export function highestNewThreshold(
  usedMinutes: number,
  allowed: number,
  notified: readonly number[],
): number | null {
  if (!(allowed > 0)) return null;
  const percent = (usedMinutes / allowed) * 100;
  let highest: number | null = null;
  for (const threshold of NOTIFY_THRESHOLDS)
    if (percent >= threshold && !notified.includes(threshold)) highest = threshold;
  return highest;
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
