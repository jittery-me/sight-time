export type Interval = [number, number];
export function accountIntervals(
  previous: Interval[],
  incoming: Interval[],
  now: number,
): { intervals: Interval[]; addedMs: number } {
  const cutoff = now - 60000;
  const old = previous.filter(([, b]) => b >= cutoff);
  const valid = incoming.filter(
    ([a, b]) =>
      Number.isFinite(a) &&
      Number.isFinite(b) &&
      b > a &&
      b - a <= 5000 &&
      a >= cutoff &&
      b <= now + 1000,
  );
  const duration = (items: Interval[]) => items.reduce((n, [a, b]) => n + b - a, 0);
  const merged: Interval[] = [];
  for (const [a, b] of [...old, ...valid].sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  return { intervals: merged, addedMs: duration(merged) - duration(old) };
}
