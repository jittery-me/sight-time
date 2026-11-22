// @vitest-environment jsdom
import { it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { clearToken, setToken, getGoogleAuthUrl } from './lib/auth';
vi.mock('./lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue({ devices: [] }),
  jsonBody: JSON.stringify,
}));
afterEach(() => {
  cleanup();
  clearToken();
});
it('guards parent routes', async () => {
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <App />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeTruthy();
});
it('shows devices to an authenticated parent', async () => {
  setToken('token');
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <App />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Devices' })).toBeTruthy();
});

it('updates the app shell immediately when OAuth stores a new session', async () => {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <App />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeTruthy();
  act(() => setToken('new-token'));
  expect(await screen.findByRole('button', { name: 'Sign out' })).toBeTruthy();
});

it('completes an OAuth callback into the protected device list', async () => {
  const state = new URL(getGoogleAuthUrl('client')).searchParams.get('state');
  window.history.replaceState(
    null,
    '',
    `/login#access_token=callback-token&expires_in=3600&state=${state}`,
  );
  render(
    <MemoryRouter initialEntries={['/login']}>
      <App />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Devices' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
});
