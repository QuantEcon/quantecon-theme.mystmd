import { normalizeBaseURL, type PageLoader } from '@myst-theme/common';
import { getCDNUrl } from '@quantecon/theme-common/backend/loaders.server';
import { inlineDiagrams, type MdNode } from './diagrams';
import { sanitizeSvg } from './svg';

// Each failure is logged once per server process: a page is rendered for
// its HTML and again for its JSON, and under `myst start` on every visit.
const warned = new Set<string>();

function warnOnce(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(message);
}

/**
 * The page with its diagrams' SVG placed inline (app/diagrams.ts), read
 * from the content server `getPage` reads the page from. The static
 * renderer (`myst build --html`) runs the same loaders against the same
 * server, so a static page has its diagrams inline too.
 */
export async function withDiagrams<T extends Pick<PageLoader, 'mdast'>>(page: T): Promise<T> {
  await inlineDiagrams(page.mdast as MdNode, {
    roots: {
      content: getCDNUrl(''),
      // As the shared loaders point a page's files at the static folder.
      public: `${normalizeBaseURL(process.env.BASE_URL ?? '')}/_public/`,
    },
    fetch,
    sanitize: sanitizeSvg,
    warn: warnOnce,
  });
  return page;
}
