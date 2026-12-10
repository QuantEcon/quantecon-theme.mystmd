import { renderToString } from 'react-dom/server';
import { colorSchemeLoaderSource } from '@quantecon/theme-common/colorSchemeCore';
import type { HarnessOptions } from './app';
import { App } from './app';

/** The page's markup and its blocking loader, rendered as a theme's server would. */
export function render(options: HarnessOptions) {
  return {
    app: renderToString(<App {...options} />),
    loader: colorSchemeLoaderSource(options.defaultScheme),
  };
}
