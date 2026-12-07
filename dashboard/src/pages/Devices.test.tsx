// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Devices from './Devices';
import { apiFetch } from '../lib/api';
vi.mock('../lib/api', () => ({ apiFetch: vi.fn(), jsonBody: JSON.stringify }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
it('shows an empty state and generates a pairing code', async () => {
  vi.mocked(apiFetch).mockImplementation(async (path) =>
    path === '/devices' ? { devices: [] } : { code: 'ABC234', expiresAt: Date.now() + 300000 },
  );
  render(
    <MemoryRouter>
      <Devices />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Your first device starts here')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pair a device' }));
  expect(await screen.findByText('ABC234')).toBeTruthy();
  expect(screen.getByText(/Open Parent settings/)).toBeTruthy();
});
it('displays uninstall alerts with device names', async () => {
  vi.mocked(apiFetch).mockResolvedValue({
    devices: [
      {
        id: 'd',
        name: 'Alex’s Chromebook',
        pairedAt: '2026-11-21',
        lastSyncedAt: Date.UTC(2026, 10, 21, 12),
        uninstalledAt: '2026-11-21 12:00:00',
      },
    ],
  });
  render(
    <MemoryRouter>
      <Devices />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Extension removed')).toBeTruthy();
  expect(screen.getByRole('link', { name: /Alex’s Chromebook/ })).toBeTruthy();
  expect(screen.getByText(/Last synced/).querySelector('time')?.dateTime).toBe(
    '2026-11-21T12:00:00.000Z',
  );
});
