import { normalizeBaseURL, type PageLoader } from '@myst-theme/common';
import { getCDNUrl } from '@quantecon/theme-common/backend/loaders.server';
import { readSvg } from './diagrams';
import { sanitizeOutputHtml } from './outputHtml.server';
import { prepareOutputs } from './outputs';

// Each failure is logged once per server process: a page is rendered for
// its HTML and again for its JSON, and under `myst start` on every visit.
const warned = new Set<string>();

function warnOnce(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(message);
}

/**
 * The page with its cells' outputs prepared (app/outputs.ts): what mystmd
 * stored in files read from the content server `getPage` reads the page
 * from, each HTML output sanitised (app/outputHtml.server.ts), and each
 * Plotly figure read. The static renderer (`myst build --html`) runs the
 * same loaders against the same server, so a static page has them too.
 */
export async function withOutputs<T extends Pick<PageLoader, 'mdast'>>(page: T): Promise<T> {
  await prepareOutputs(page.mdast as Parameters<typeof prepareOutputs>[0], {
    roots: {
      content: getCDNUrl(''),
      // As the shared loaders point a page's files at the static folder.
      public: `${normalizeBaseURL(process.env.BASE_URL ?? '')}/_public/`,
    },
    // The diagram loader's reader: a file's text from the content server,
    // up to a size, within a time limit.
    read: (url, maxBytes) => readSvg(url, { fetch, maxBytes }),
    sanitize: sanitizeOutputHtml,
    warn: warnOnce,
  });
  return page;
}
