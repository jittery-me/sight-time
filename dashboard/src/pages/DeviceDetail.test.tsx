// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import DeviceDetail from './DeviceDetail';
import { apiFetch } from '../lib/api';
vi.mock('../lib/api', () => ({
  apiFetch: vi.fn(),
  jsonBody: JSON.stringify,
  localDate: () => '2026-11-21',
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
it('edits limits and grants extra time while showing usage', async () => {
  vi.mocked(apiFetch).mockImplementation(async (path, options) => {
    if (options?.method) return { ok: true };
    if (path.startsWith('/settings/'))
      return { sites: [{ domain: 'youtube.com', dailyMinutes: 30 }], overrides: [] };
    if (path.startsWith('/overrides/')) return { overrides: [] };
    if (path.startsWith('/usage/'))
      return { records: [{ domain: 'youtube.com', date: '2026-11-21', minutes: 12 }] };
    return { devices: [{ id: 'd', name: 'Family Chromebook' }] };
  });
  render(
    <MemoryRouter initialEntries={['/dashboard/d']}>
      <Routes>
        <Route path="/dashboard/:id" element={<DeviceDetail />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByText('youtube.com')).toBeTruthy();
  expect(screen.getByRole('progressbar').getAttribute('value')).toBe('12');
  fireEvent.change(screen.getByLabelText('Daily minutes for youtube.com'), {
    target: { value: '45' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save limits' }));
  await waitFor(() =>
    expect(apiFetch).toHaveBeenCalledWith(
      '/settings/d',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ sites: [{ domain: 'youtube.com', dailyMinutes: 45 }] }),
      }),
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Grant extra time to youtube.com' }));
  await waitFor(() =>
    expect(apiFetch).toHaveBeenCalledWith(
      '/overrides',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          deviceId: 'd',
          domain: 'youtube.com',
          extraMinutes: 15,
          date: '2026-11-21',
        }),
      }),
    ),
  );
  expect(await screen.findByRole('status')).toBeTruthy();
});
