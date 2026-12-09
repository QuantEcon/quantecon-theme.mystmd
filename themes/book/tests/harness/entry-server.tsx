import { renderToString } from 'react-dom/server';
import type { DefaultColorScheme } from '@quantecon/theme-common/colorScheme';
import { colorSchemeLoaderSource } from '@quantecon/theme-common/colorSchemeCore';
import { App } from './app';

/** The page's markup and its blocking loader, rendered as a theme's server would. */
export function render(defaultScheme: DefaultColorScheme) {
  return {
    app: renderToString(<App defaultScheme={defaultScheme} />),
    loader: colorSchemeLoaderSource(defaultScheme),
  };
}
