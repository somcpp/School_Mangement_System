/**
 * @file ThemeContext.tsx
 * @description The chosen colour theme and light or dark mode, remembered on this device.
 * It only sets `data-theme` and `.dark` on <html>; src/index.css does the rest.
 * index.html sets the same two things before the first paint.
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export const COLOURS = ['pink', 'lavender', 'mint', 'peach', 'butter', 'sky'] as const;
export type Colour = (typeof COLOURS)[number];
export type Mode = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  colour: Colour;
  setColour: (colour: Colour) => void;
  mode: Mode;
  setMode: (mode: Mode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const COLOUR_KEY = 'schoolhub-colour';
const MODE_KEY = 'schoolhub-theme';

const read = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
  const saved = localStorage.getItem(key) as T | null;
  return saved && allowed.includes(saved) ? saved : fallback;
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [colour, setColourState] = useState(() => read(COLOUR_KEY, COLOURS, 'pink'));
  const [mode, setModeState] = useState(() => read<Mode>(MODE_KEY, ['light', 'dark', 'system'], 'light'));

  useEffect(() => {
    document.documentElement.dataset.theme = colour;
  }, [colour]);

  useEffect(() => {
    const device = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () =>
      document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && device.matches));
    apply();
    device.addEventListener('change', apply);
    return () => device.removeEventListener('change', apply);
  }, [mode]);

  const setColour = useCallback((next: Colour) => {
    setColourState(next);
    localStorage.setItem(COLOUR_KEY, next);
  }, []);
  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    localStorage.setItem(MODE_KEY, next);
  }, []);

  return <ThemeContext.Provider value={{ colour, setColour, mode, setMode }}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
}
