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
  colorSchemeLoaderSource,
  completeColorSchemeState,
  isColorSchemeChoice,
  isStoredChoice,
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
 * upstream's pair with the fallback made configurable, a third state, Auto,
 * and only the reader's own choice stored, under upstream's key;
 * colorSchemeCore.ts has the rules and says how the choice is stored.
 */

/** Runs before hydration and sets the <html> class and `data-color-scheme`. */
export function DefaultThemeLoader({ defaultScheme }: { defaultScheme: DefaultColorScheme }) {
  return <script dangerouslySetInnerHTML={{ __html: colorSchemeLoaderSource(defaultScheme) }} />;
}

function storedChoice(): ResolvedColorScheme | null {
  try {
    const value = localStorage.getItem(MYST_THEME_KEY);
    return isStoredChoice(value) ? value : null;
  } catch {
    return null;
  }
}

function localStorageIfAllowed(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Light or dark is stored; Auto is no value, so it removes the key. */
function storeChoice(choice: ColorSchemeChoice) {
  try {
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
  /** The site default, which says whether a toggle offers Auto. */
  defaultScheme: DefaultColorScheme;
  /**
   * The reader chose `next` with a toggle: apply it and store it. Auto clears
   * the choice, so the page takes the site default, as the next page will.
   */
  choose: (next: ColorSchemeChoice) => void;
  /** ThemeProvider's setter, which upstream's `nextTheme` calls: also a choice. */
  setTheme: (theme: Theme) => void;
}

/**
 * Upstream's `useTheme` with a configurable fallback and a third, Auto, state.
 * The first render takes whatever the blocking loader put on <html>, so it
 * matches the hydrated markup. Where the loader did not run, or found a
 * scheme class already there and left <html> alone, the state is completed
 * on mount (`completeColorSchemeState`), and Document then puts the class and
 * `data-color-scheme` on <html>. The OS-preference listener moves the page
 * only while the state on show is Auto: a default of `system` with no choice.
 * Nothing the OS picks is stored. A choice stored in another tab, or its
 * removal, is taken up here at once, so a page never shows Auto while it no
 * longer follows the OS.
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
      const stored = next === 'auto' ? null : next;
      const { shown, scheme } = resolveColorScheme(stored, defaultScheme, prefersLight);
      setState({ shown, scheme });
      storeChoice(next);
    },
    [defaultScheme],
  );

  const setTheme = useCallback((theme: Theme) => choose(theme as ColorSchemeChoice), [choose]);

  useEffect(() => {
    const mq = window.matchMedia(PREFERS_LIGHT_MQ);
    // A page the loader did not set up: blocked by a content security policy,
    // or left alone because a scheme class was already on <html>.
    setState((prev) => completeColorSchemeState(prev, storedChoice(), defaultScheme, mq.matches));
    const onChange = () => {
      const scheme = mq.matches ? 'light' : 'dark';
      setState((prev) => (prev.shown === 'auto' && prev.scheme !== scheme ? { ...prev, scheme } : prev));
    };
    // Once now, for a switch between the loader and hydration.
    onChange();
    // A choice made in another tab, by our toggle or upstream's, or its
    // removal (Auto there, or `localStorage.clear()`): this page takes it up,
    // the default where there is none.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== MYST_THEME_KEY && event.key !== null) return;
      if (event.storageArea !== localStorageIfAllowed()) return;
      const stored = event.key === null ? null : event.newValue;
      const { shown, scheme } = resolveColorScheme(stored, defaultScheme, mq.matches);
      setState((prev) => (prev.shown === shown && prev.scheme === scheme ? prev : { shown, scheme }));
    };
    mq.addEventListener('change', onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [defaultScheme]);

  return { ...state, defaultScheme, choose, setTheme };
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
