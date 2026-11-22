// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from './Login';
afterEach(cleanup);
it('explains Google configuration before attempting OAuth', () => {
  render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'A little balance, every day.' })).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Continue with Google' }).hasAttribute('disabled'),
  ).toBe(true);
});
