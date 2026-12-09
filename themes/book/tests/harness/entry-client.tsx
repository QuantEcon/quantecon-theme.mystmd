import { hydrateRoot } from 'react-dom/client';
import type { DefaultColorScheme } from '@quantecon/theme-common/colorScheme';
import { App } from './app';

const root = document.getElementById('app')!;
hydrateRoot(root, <App defaultScheme={root.dataset.default as DefaultColorScheme} />);
