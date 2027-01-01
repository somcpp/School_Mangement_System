import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../context/ThemeContext';
import { DarkButton } from './ThemePicker';

const device = (dark: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
const show = () => render(<ThemeProvider><DarkButton /></ThemeProvider>);
const isDark = () => document.documentElement.classList.contains('dark');

beforeEach(() => localStorage.clear());

it('switches to dark and back, and remembers it', () => {
  device(false);
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
  expect(isDark()).toBe(true);
  expect(localStorage.getItem('schoolhub-theme')).toBe('dark');
  fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
  expect(isDark()).toBe(false);
});

it('offers light when the device made it dark', () => {
  localStorage.setItem('schoolhub-theme', 'system');
  device(true);
  show();
  expect(isDark()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
  expect(isDark()).toBe(false);
});
