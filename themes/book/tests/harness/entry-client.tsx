import { hydrateRoot } from 'react-dom/client';
import type { HarnessOptions } from './app';
import { App } from './app';

const root = document.getElementById('app')!;
const options = JSON.parse(root.dataset.options!) as HarnessOptions;
hydrateRoot(root, <App {...options} />);
