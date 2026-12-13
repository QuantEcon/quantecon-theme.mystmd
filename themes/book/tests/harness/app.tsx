import { useEffect, useState } from 'react';
import type { Theme } from '@myst-theme/providers';
import { ThemeProvider } from '@myst-theme/providers';
import type { DefaultColorScheme } from '@quantecon/theme-common/colorScheme';
import { ColorSchemeProvider, useColorScheme } from '@quantecon/theme-common/colorScheme';
import type { ColorSchemeLabels } from '@quantecon/theme-common/colorSchemeCore';
import { ColorSchemeToggle } from '@quantecon/theme-common/components/ColorSchemeToggle';

export interface HarnessOptions {
  defaultScheme: DefaultColorScheme;
  /** No site default: the toggle under a plain ThemeProvider, as on upstream's hook. */
  upstream?: boolean;
  /** A translated edition's labels. */
  labels?: Partial<ColorSchemeLabels>;
}

/**
 * The shared three-way toggle on its own, for tests/harness/color-scheme.spec.ts:
 * the book's toggle does not turn Auto on (the manual's does), so this page
 * does, with the real hook, context and toggle. With `upstream`, there is no site default and no provider, and
 * a plain theme state stands in for upstream's hook.
 */
export function App(options: HarnessOptions) {
  return options.upstream ? <WithoutDefault {...options} /> : <WithDefault {...options} />;
}

/**
 * It mounts below <html>, so it keeps the class and `data-color-scheme` in
 * step itself, as Document's render of <html> does.
 */
function useRoot(scheme: string | null, shown?: string | null) {
  useEffect(() => {
    const root = document.documentElement;
    if (scheme && !root.classList.contains(scheme)) {
      root.classList.remove('light', 'dark');
      root.classList.add(scheme);
    }
    if (shown && root.getAttribute('data-color-scheme') !== shown) {
      root.setAttribute('data-color-scheme', shown);
    }
  }, [scheme, shown]);
  // Tells the spec that hydration is over.
  useEffect(() => document.body.setAttribute('data-hydrated', ''), []);
}

function WithDefault({ defaultScheme, labels }: HarnessOptions) {
  const colorScheme = useColorScheme({ defaultScheme });
  const { scheme, shown } = colorScheme;
  useRoot(scheme, shown);
  return (
    <ColorSchemeProvider value={colorScheme}>
      <ThemeProvider theme={scheme as Theme} setTheme={colorScheme.setTheme} renderers={{}}>
        <Page labels={labels} />
      </ThemeProvider>
    </ColorSchemeProvider>
  );
}

function WithoutDefault({ labels }: HarnessOptions) {
  // The loader put the scheme's class on <html>; the server knows none.
  const [theme, setTheme] = useState<Theme | null>(() =>
    typeof document === 'object' && document.documentElement.classList.contains('dark')
      ? ('dark' as Theme)
      : typeof document === 'object' && document.documentElement.classList.contains('light')
        ? ('light' as Theme)
        : null,
  );
  useRoot(theme);
  return (
    <ThemeProvider theme={theme} setTheme={setTheme} renderers={{}}>
      <Page labels={labels} />
    </ThemeProvider>
  );
}

function Page({ labels }: { labels?: Partial<ColorSchemeLabels> }) {
  return (
    <main>
      <p>A page with the shared colour-scheme toggle.</p>
      <ColorSchemeToggle auto icons={{ light: 'L', dark: 'D', auto: 'A' }} labels={labels} />
    </main>
  );
}
