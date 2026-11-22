// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://youtube.com/watch?v=test"}
import { it, expect, vi } from 'vitest';
it('blocks exhausted usage and unblocks when extra time arrives or the day changes', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 21, 12));
  let bonus = 0;
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: vi.fn(async () => ({
        sites: [{ domain: 'youtube.com', dailyMinutes: 30 }],
        usage: [{ domain: 'youtube.com', date: '2026-11-21', minutes: 30 }],
        overrides: bonus
          ? [{ domain: 'youtube.com', date: '2026-11-21', extraMinutes: bonus }]
          : [],
      })),
    },
  });
  try {
    await import('./tracker');
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector('[role="dialog"]')).not.toBe(null);
    bonus = 15;
    await vi.advanceTimersByTimeAsync(10000);
    expect(document.querySelector('[role="dialog"]')).toBe(null);
    bonus = 0;
    await vi.advanceTimersByTimeAsync(10000);
    expect(document.querySelector('[role="dialog"]')).not.toBe(null);
    vi.setSystemTime(new Date(2026, 10, 22, 0, 0, 0));
    await vi.advanceTimersByTimeAsync(1000);
    expect(document.querySelector('[role="dialog"]')).toBe(null);
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
