import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Theme } from '@myst-theme/providers';
import type {
  ColorSchemeChoice,
  DefaultColorScheme,
  ResolvedColorScheme,
} from './colorSchemeCore';
import {
  MYST_THEME_KEY,
  PREFERS_LIGHT_MQ,
  QUANTECON_KEY,
  colorSchemeLoaderSource,
  isColorSchemeChoice,
  resolveColorScheme,
} from './colorSchemeCore';

export type { ColorSchemeChoice, DefaultColorScheme, ResolvedColorScheme } from './colorSchemeCore';
export { normaliseColorScheme } from './colorSchemeCore';

/**
 * A site-level default colour scheme, for themes that offer one (the book
 * theme's `default_color_scheme` option), and the reader's choice of light,
 * dark or Auto over it.
 *
 * Upstream's `useTheme` / `BlockingThemeLoader` (@myst-theme/site) always fall
 * back to the reader's OS preference. A book whose figures are drawn for white
 * paper wants light unless the reader chooses otherwise, which the converted
 * editions got by rewriting every built page (`light_default.py`). These are
 * upstream's pair with the fallback made configurable and the reader's choice
 * kept apart from OS switches; colorSchemeCore.ts has the rules and says how
 * the choice is stored.
 */

/** Runs before hydration and sets the <html> class and `data-color-scheme`. */
export function DefaultThemeLoader({ defaultScheme }: { defaultScheme: DefaultColorScheme }) {
  return <script dangerouslySetInnerHTML={{ __html: colorSchemeLoaderSource(defaultScheme) }} />;
}

function storedChoice(): ColorSchemeChoice | null {
  try {
    const value = localStorage.getItem(QUANTECON_KEY);
    return isColorSchemeChoice(value) ? value : null;
  } catch {
    return null;
  }
}

function storeChoice(choice: ColorSchemeChoice) {
  try {
    localStorage.setItem(QUANTECON_KEY, choice);
    if (choice === 'auto') localStorage.removeItem(MYST_THEME_KEY);
    else localStorage.setItem(MYST_THEME_KEY, choice);
  } catch {
    // storage blocked: the choice lasts for this page only
  }
}

interface ColorSchemeState {
  /** The scheme on screen; null on the server, which cannot know it. */
  scheme: ResolvedColorScheme | null;
  /** The state a toggle shows: the reader's choice, or the default. */
  shown: ColorSchemeChoice | null;
}

export interface ColorScheme extends ColorSchemeState {
  /** The reader chose `next` with a toggle: apply it and store it. */
  choose: (next: ColorSchemeChoice) => void;
  /** ThemeProvider's setter, which upstream's `nextTheme` calls: also a choice. */
  setTheme: (theme: Theme) => void;
}

/**
 * Upstream's `useTheme` with a configurable fallback and a third, Auto, state.
 * The first render takes whatever the blocking loader put on <html>, so it
 * matches the hydrated markup. The OS-preference listener moves the page only
 * while the state on show is Auto: a default of `system` with no choice, or a
 * choice of Auto. Nothing the OS picks is stored.
 */
export function useColorScheme({
  defaultScheme,
}: {
  defaultScheme: DefaultColorScheme;
}): ColorScheme {
  const [state, setState] = useState<ColorSchemeState>(() => {
    if (typeof window !== 'object') return { scheme: null, shown: null };
    const root = document.documentElement;
    const scheme = root.classList.contains('dark')
      ? 'dark'
      : root.classList.contains('light')
        ? 'light'
        : null;
    const attr = root.getAttribute('data-color-scheme');
    return { scheme, shown: isColorSchemeChoice(attr) ? attr : null };
  });

  const choose = useCallback(
    (next: ColorSchemeChoice) => {
      const prefersLight = window.matchMedia(PREFERS_LIGHT_MQ).matches;
      setState({ shown: next, scheme: resolveColorScheme(next, defaultScheme, prefersLight).scheme });
      storeChoice(next);
    },
    [defaultScheme],
  );

  const setTheme = useCallback((theme: Theme) => choose(theme as ColorSchemeChoice), [choose]);

  useEffect(() => {
    const mq = window.matchMedia(PREFERS_LIGHT_MQ);
    const onChange = () => {
      // A light or dark choice made in another tab since this page loaded wins.
      const stored = storedChoice();
      if (stored === 'light' || stored === 'dark') return;
      const scheme = mq.matches ? 'light' : 'dark';
      setState((prev) => (prev.shown === 'auto' && prev.scheme !== scheme ? { ...prev, scheme } : prev));
    };
    // Once now, for a switch between the loader and hydration.
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return { ...state, choose, setTheme };
}

const ColorSchemeContext = createContext<ColorScheme | null>(null);

/** Provided by Document when the theme passes a `defaultColorScheme`. */
export function ColorSchemeProvider({
  value,
  children,
}: {
  value: ColorScheme | null;
  children: React.ReactNode;
}) {
  return <ColorSchemeContext.Provider value={value}>{children}</ColorSchemeContext.Provider>;
}

/** The colour-scheme state, for a toggle; null outside the provider. */
export function useColorSchemeChoice(): ColorScheme | null {
  return useContext(ColorSchemeContext);
}
