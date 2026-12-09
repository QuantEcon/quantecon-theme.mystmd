import { useEffect } from 'react';
import type { Theme } from '@myst-theme/providers';
import { ThemeProvider } from '@myst-theme/providers';
import type { DefaultColorScheme } from '@quantecon/theme-common/colorScheme';
import { ColorSchemeProvider, useColorScheme } from '@quantecon/theme-common/colorScheme';
import { ColorSchemeToggle } from '@quantecon/theme-common/components/ColorSchemeToggle';

/**
 * The shared three-way toggle on its own, for tests/harness/color-scheme.spec.ts:
 * no theme turns Auto on yet, so this page does, with the real hook, context
 * and toggle. It mounts below <html>, so it keeps the class and
 * `data-color-scheme` in step itself, as Document's render of <html> does.
 */
export function App({ defaultScheme }: { defaultScheme: DefaultColorScheme }) {
  const colorScheme = useColorScheme({ defaultScheme });
  const { scheme, shown } = colorScheme;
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
  return (
    <ColorSchemeProvider value={colorScheme}>
      <ThemeProvider theme={scheme as Theme} setTheme={colorScheme.setTheme} renderers={{}}>
        <main>
          <p>A page with the shared colour-scheme toggle.</p>
          <ColorSchemeToggle auto icons={{ light: 'L', dark: 'D', auto: 'A' }} />
        </main>
      </ThemeProvider>
    </ColorSchemeProvider>
  );
}
