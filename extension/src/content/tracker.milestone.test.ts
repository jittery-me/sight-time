// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://youtube.com/watch?v=test"}
import { it, expect, vi } from 'vitest';
it('shows and dismisses a threshold toast reported by the service worker', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 21, 12));
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: vi.fn(async () => ({
        sites: [{ domain: 'youtube.com', dailyMinutes: 30 }],
        usage: [{ domain: 'youtube.com', date: '2026-11-21', minutes: 20 }],
        overrides: [],
        milestone: { domain: 'youtube.com', used: 20, allowed: 30, threshold: 50 },
      })),
    },
  });
  try {
    await import('./tracker');
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector('[role="status"]')).not.toBe(null);
    await vi.advanceTimersByTimeAsync(8000);
    expect(document.querySelector('[role="status"]')).toBe(null);
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
