import { pageJsonLoader } from '@quantecon/theme-common/routes/page.json.server';
import { withDiagrams } from '~/diagrams.server';

// A cross-reference preview draws a diagram from here as the page does.
export const loader = pageJsonLoader(withDiagrams);
