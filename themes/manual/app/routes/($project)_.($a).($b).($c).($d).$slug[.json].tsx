import { pageJsonLoader } from '@quantecon/theme-common/routes/page.json.server';
import { withDiagrams } from '~/diagrams.server';
import { withOutputs } from '~/outputs.server';

// A cross-reference preview draws a diagram, and a cell's outputs, from here
// as the page does.
export const loader = pageJsonLoader((page) => withDiagrams(page).then(withOutputs));
