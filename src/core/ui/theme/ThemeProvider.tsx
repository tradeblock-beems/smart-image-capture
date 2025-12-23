'use client';

import { createContext, useContext, ReactNode } from 'react';
import { CaptureTheme, defaultTheme } from './types';

interface ThemeContextValue {
  theme: CaptureTheme;
}

const ThemeContext = createContext<ThemeContextValue>({ theme: defaultTheme });

interface ThemeProviderProps {
  children: ReactNode;
  theme?: Partial<CaptureTheme>;
}

/**
 * Provider for capture UI theme
 */
export function ThemeProvider({ children, theme: customTheme }: ThemeProviderProps) {
  // Merge custom theme with defaults
  const theme: CaptureTheme = customTheme
    ? {
        colors: { ...defaultTheme.colors, ...customTheme.colors },
        animation: { ...defaultTheme.animation, ...customTheme.animation },
        typography: { ...defaultTheme.typography, ...customTheme.typography },
      }
    : defaultTheme;

  return (
    <ThemeContext.Provider value={{ theme }}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * Hook to access the theme
 */
export function useTheme(): CaptureTheme {
  const context = useContext(ThemeContext);
  return context.theme;
}
