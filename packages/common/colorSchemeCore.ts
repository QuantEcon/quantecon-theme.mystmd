/**
 * The colour-scheme rules shared by the blocking loader and the React hook in
 * colorScheme.tsx, with no React and no DOM, so tests/unit/color-scheme.test.mjs
 * runs them under `node --test` with type stripping, the loader's source
 * included (in `node:vm`, against stand-ins for storage and `matchMedia`).
 *
 * WHAT A PAGE OPENS IN
 *
 *   the reader's choice  >  the site default  >  the OS preference
 *
 * where the OS preference applies when the default is `system`, and when the
 * reader chose Auto. A choice is one of light, dark or auto, and it is stored
 * under QUANTECON_KEY only when the reader uses a toggle.
 *
 * WHY A KEY OF OUR OWN
 *
 * Upstream's hook (@myst-theme/site `useTheme`), which the lecture theme runs
 * while it sets no default, stores every switch of the OS appearance under
 * `myst:theme`, as though the reader had chosen it. A stored `myst:theme` is
 * therefore not evidence of a choice, and once a site sets a default, readers
 * whose OS once switched would keep that scheme and never see the default.
 * So the choice lives under its own key, and a `myst:theme` with no
 * QUANTECON_KEY beside it counts as no choice: the site default applies. A
 * reader who chose before this change chooses once more. A choice of light or
 * dark is still written to `myst:theme` too, so that pages on the same origin
 * which run upstream's hook open in it; a choice of Auto removes it, so those
 * pages follow the OS as well.
 */
export type DefaultColorScheme = 'light' | 'dark' | 'system';
export type ColorSchemeChoice = 'light' | 'dark' | 'auto';
export type ResolvedColorScheme = 'light' | 'dark';

/** The reader's choice: light, dark or auto. Written only by a toggle. */
export const QUANTECON_KEY = 'quantecon:color-scheme';
/** Upstream's key, kept in step for pages that run upstream's hook. */
export const MYST_THEME_KEY = 'myst:theme';
export const PREFERS_LIGHT_MQ = '(prefers-color-scheme: light)';

export function isColorSchemeChoice(value: unknown): value is ColorSchemeChoice {
  return value === 'light' || value === 'dark' || value === 'auto';
}

const warned = new Set<string>();

/**
 * A site's `default_color_scheme`, checked. Unset or empty gives `fallback`,
 * the theme's documented default, without a word. `light`, `dark` and
 * `system`, in any case and with surrounding spaces, are taken as they are.
 * Anything else also gives `fallback`, and `warn` (the console by default)
 * reports it, once per value for the life of the module: once per process on
 * the server, where it reaches the `myst start` or `myst build --html` output
 * as a line on stderr, and once per page in the browser's console.
 *
 * `fallback` may be undefined, for a theme whose default is to leave the
 * choice to upstream's hook.
 */
export function normaliseColorScheme<F extends DefaultColorScheme | undefined>(
  value: unknown,
  fallback: F,
  warn: (message: string) => void = (message) => console.warn(message),
): DefaultColorScheme | F {
  if (value === undefined || value === null) return fallback;
  const v = String(value).trim().toLowerCase();
  if (v === '') return fallback;
  if (v === 'light' || v === 'dark' || v === 'system') return v;
  const raw = String(value);
  if (!warned.has(raw)) {
    warned.add(raw);
    warn(invalidColorSchemeMessage(raw, fallback));
  }
  return fallback;
}

/** The warning's wording, which docs/dark-mode.md quotes. */
export function invalidColorSchemeMessage(
  raw: string,
  fallback: DefaultColorScheme | undefined,
): string {
  const used =
    fallback === 'light' || fallback === 'dark'
      ? fallback
      : "the reader's operating-system setting";
  return `default_color_scheme "${raw}" is not light, dark or system; the site opens in the theme's default, ${used}.`;
}

/**
 * What the toggle shows when the reader has made no choice: the default, with
 * `system` shown as Auto, which is what it does.
 */
export function defaultChoice(defaultScheme: DefaultColorScheme): ColorSchemeChoice {
  return defaultScheme === 'system' ? 'auto' : defaultScheme;
}

/**
 * The scheme a page opens in. `stored` is whatever QUANTECON_KEY holds (null
 * when storage is blocked or empty); anything but light, dark or auto counts
 * as no choice. `shown` is the state a toggle displays.
 */
export function resolveColorScheme(
  stored: unknown,
  defaultScheme: DefaultColorScheme,
  prefersLight: boolean,
): { choice: ColorSchemeChoice | null; shown: ColorSchemeChoice; scheme: ResolvedColorScheme } {
  const choice = isColorSchemeChoice(stored) ? stored : null;
  const shown = choice ?? defaultChoice(defaultScheme);
  const scheme: ResolvedColorScheme =
    shown === 'auto' ? (prefersLight ? 'light' : 'dark') : shown;
  return { choice, shown, scheme };
}

type ColorSchemeState = { scheme: ResolvedColorScheme | null; shown: ColorSchemeChoice | null };

/**
 * The state of a page the loader did not set up, from what <html> holds, so
 * that a toggle there works and is named. With neither scheme class (the
 * loader blocked by a content security policy, say), the rules of
 * `resolveColorScheme`. With a scheme class the loader found already there,
 * and so left alone, the class stays, as the loader leaves it: the toggle
 * shows the resolved state where that agrees with the class, and the class's
 * own scheme where it does not. A state that is already whole is returned as
 * it is.
 */
export function completeColorSchemeState<S extends ColorSchemeState>(
  current: S,
  stored: unknown,
  defaultScheme: DefaultColorScheme,
  prefersLight: boolean,
): S | { scheme: ResolvedColorScheme; shown: ColorSchemeChoice } {
  if (current.scheme && current.shown) return current;
  const resolved = resolveColorScheme(stored, defaultScheme, prefersLight);
  if (!current.scheme) return { scheme: resolved.scheme, shown: resolved.shown };
  return {
    scheme: current.scheme,
    shown: resolved.scheme === current.scheme ? resolved.shown : current.scheme,
  };
}

/** The toggle's labels, which name the button in each state. */
export type ColorSchemeLabels = Record<ColorSchemeChoice, string>;

export const DEFAULT_COLOR_SCHEME_LABELS: ColorSchemeLabels = {
  light: 'Colour scheme: light',
  dark: 'Colour scheme: dark',
  auto: 'Colour scheme: Auto, following the system',
};

/**
 * A theme's labels for the toggle, each falling back to the English one, as
 * the i18n options fall back to theirs. An empty label falls back too, where
 * an i18n label would be left empty: the label is the button's only name.
 */
export function colorSchemeLabels(labels?: Partial<ColorSchemeLabels>): ColorSchemeLabels {
  const out = { ...DEFAULT_COLOR_SCHEME_LABELS };
  for (const state of ['light', 'dark', 'auto'] as const) {
    const label = labels?.[state];
    if (typeof label === 'string' && label.trim()) out[state] = label;
  }
  return out;
}

/**
 * The next state of a toggle. Two-way (the default), it swaps the scheme on
 * screen, as upstream's `nextTheme` does. Three-way, it steps light, dark,
 * Auto and round again, from the state on show.
 */
export function nextColorSchemeChoice(
  shown: ColorSchemeChoice,
  scheme: ResolvedColorScheme,
  auto: boolean,
): ColorSchemeChoice {
  if (!auto) return scheme === 'light' ? 'dark' : 'light';
  return shown === 'light' ? 'dark' : shown === 'dark' ? 'auto' : 'light';
}

/**
 * The blocking loader's source: it runs in the <head> before first paint and
 * puts the scheme's class (`light` / `dark`) and `data-color-scheme` (the
 * state a toggle shows) on <html>, by the rules of `resolveColorScheme`. ES5,
 * and every storage access is guarded: with storage blocked the page opens in
 * the default. It leaves <html> alone if a scheme class is already there.
 */
export function colorSchemeLoaderSource(defaultScheme: DefaultColorScheme): string {
  const fallback = JSON.stringify(defaultChoice(defaultScheme));
  const key = JSON.stringify(QUANTECON_KEY);
  const mq = JSON.stringify(PREFERS_LIGHT_MQ);
  return (
    '(function(){var d=document.documentElement,c=d.classList;' +
    "if(c.contains('light')||c.contains('dark'))return;" +
    `var s=null;try{s=localStorage.getItem(${key})}catch(e){}` +
    `var v=s==='light'||s==='dark'||s==='auto'?s:${fallback};` +
    `var t=v==='auto'?(window.matchMedia(${mq}).matches?'light':'dark'):v;` +
    "c.add(t);d.setAttribute('data-color-scheme',v);})();"
  );
}
