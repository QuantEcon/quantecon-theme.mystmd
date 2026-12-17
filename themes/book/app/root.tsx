import type { MetaArgs } from 'react-router';
// Stylesheets are imported for their side effect, not as URLs for `links()`:
// Vite then lists them as this route's CSS, which the static renderer re-bases
// onto the site's BASE_URL. Order is cascade order: the Tailwind bundle, then
// Thebe's, then the self-hosted fonts and KaTeX stylesheet (app/links.ts).
//
// Thebe's stylesheet is JupyterLab's, for the outputs thebe-core draws (HTML
// such as a pandas table, widgets). `@myst-theme/styles` colours a pandas
// table black and sets the dark scheme's `--jp-*` colours on `html.dark` for
// this stylesheet to apply, so without it a table is black on the dark page.
import '~/styles/app.css';
import 'thebe-core/dist/lib/thebe-core.css';
import '~/links';
import { getCDNUrl, getConfig } from '@quantecon/theme-common/backend/loaders.server';
import type { SiteLoader } from '@myst-theme/common';
import type { SiteManifest } from 'myst-config';
import {
  responseNoSite,
  getMetaTagsForSite,
  ContentReload,
  SkipTo,
  renderers as defaultRenderers,
} from '@myst-theme/site';
import { createSearch as createMiniSearch } from '@myst-theme/search-minisearch';
import { Outlet, useLoaderData } from 'react-router';
import type { NodeRenderers } from '@myst-theme/providers';
import { mergeRenderers, SearchFactoryProvider } from '@myst-theme/providers';
import type { ISearch, MystSearchIndex } from '@myst-theme/search';
import { SEARCH_ATTRIBUTES_ORDERED } from '@myst-theme/search';
import { useCallback } from 'react';
import { JUPYTER_RENDERERS } from '@myst-theme/jupyter';
import { LIST_RENDERERS } from '@quantecon/theme-common/renderers/lists';
import { Document } from '@quantecon/theme-common/components/Document';
import { normaliseColorScheme } from '@quantecon/theme-common/colorScheme';
import { htmlDir, htmlLang } from '@quantecon/theme-common/i18n';
import { normalizeBaseurl } from '@quantecon/theme-common/seo';
import { BOOK_RENDERERS } from './renderers';
import { MASTHEAD_HEIGHT } from './components/BookShell';
import type { BookOptions, BookSiteLoader } from './types';
import { readCitationBibOnce } from './cite';
import { ErrorBoundary as SharedErrorBoundary } from '@quantecon/theme-common/components/ErrorBoundary';
export { shouldRevalidate } from '@quantecon/theme-common/revalidate';

const RENDERERS: NodeRenderers = mergeRenderers([
  defaultRenderers,
  JUPYTER_RENDERERS,
  // Fancy ordered lists: (a), (i), iv. markers from the QuantEcon mystmd fork,
  // so a book needs no fancy-lists plugin of its own.
  LIST_RENDERERS,
  // Theorem environments, code cards and numbered headings (app/renderers.tsx).
  BOOK_RENDERERS,
]);

export function meta({ loaderData }: MetaArgs<typeof loader>) {
  return getMetaTagsForSite({
    // Typed as required; a site without a title has always passed undefined.
    title: loaderData?.config?.title as string,
    description: loaderData?.config?.description,
    twitter: loaderData?.config?.options?.twitter,
  });
}

/**
 * Inline first-paint CSS. Only what must be right before the stylesheet
 * lands: the paper colour (so a dark-mode load does not flash white, and a
 * light one not flash the browser default) and the body face. Zero
 * specificity, so the real stylesheet always wins; every property here is
 * also declared there. Keep in step with styles/manuscript.css.
 */
const CRITICAL_CSS = `
:where(html){font-family:"Newsreader Variable",Georgia,serif;background:#faf8f3;color:#1d1b16}
:where(html.dark){background:#16161a;color:#e9e6df}
:where(body){margin:0}
`;

// No `links()`: the stylesheets are this route's CSS (the imports at the top
// of the file), and the shared Document emits the icon and `/myst-theme.css`
// under the base URL, on error pages too.

export async function loader(): Promise<BookSiteLoader> {
  const baseURL = normalizeBaseurl(process.env.BASE_URL);
  const config = await getConfig().catch(() => null);
  if (!config) throw responseNoSite();
  return {
    config,
    CONTENT_CDN_PORT: process.env.CONTENT_CDN_PORT ?? 3100,
    // Fixed at build time: true only in the pre-renderer (renderer.ts), which
    // `npm run build:renderer` builds with VITE_BUILD_HTML set.
    STATIC_BUILD: !!import.meta.env.VITE_BUILD_HTML,
    BASE_URL: baseURL,
    CITATION_BIB: await citationBib(config),
  };
}

/**
 * The text of the book's own BibTeX file (the `citation_bib` site option),
 * for the Cite menu on every page, read here on the server so the menu needs
 * no request of its own. mystmd copies a `file` option's file into the
 * site's public files and gives its path there (`/citation-<hash>.bib`).
 * The shared loader points only the options it knows (logo, favicon, style)
 * at the content server, so this one is still that path, and the file is
 * read from the content server, as the `style` option's stylesheet is: once
 * per file, not for every page, within a time limit and up to a size
 * (app/cite.ts).
 */
async function citationBib(config: SiteManifest): Promise<string | undefined> {
  const path = (config.options as BookOptions | undefined)?.citation_bib;
  if (typeof path !== 'string' || !path) return undefined;
  return readCitationBibOnce(/^https?:\/\//.test(path) ? path : getCDNUrl(path.replace(/^\/+/, '')));
}

function createSearch(index: MystSearchIndex): ISearch {
  return createMiniSearch(index.records, {
    fields: SEARCH_ATTRIBUTES_ORDERED as any as string[],
    storeFields: ['hierarchy', 'content', 'url', 'type', 'id', 'position'],
    idField: 'id',
    searchOptions: { fuzzy: 0.2, prefix: true },
  });
}

// Upstream's error page, in the shared Document so its head links carry the
// base URL, and in the book's default colour scheme, light unless the book
// says otherwise, as App below.
export function ErrorBoundary() {
  return <SharedErrorBoundary fallbackColorScheme="light" />;
}

export default function App() {
  const { config, CONTENT_CDN_PORT, STATIC_BUILD, BASE_URL } = useLoaderData<SiteLoader>();
  const searchFactory = useCallback((index: MystSearchIndex) => createSearch(index), []);
  const options: BookOptions = (config as any)?.options ?? {};
  // Light unless the book says otherwise: figures are drawn for white paper.
  // A value that is not light, dark or system also gives light, with a warning.
  const scheme = normaliseColorScheme(options.default_color_scheme, 'light');

  return (
    <SearchFactoryProvider factory={searchFactory}>
      <Document
        config={config}
        scripts={STATIC_BUILD ? undefined : <ContentReload port={CONTENT_CDN_PORT} />}
        staticBuild={STATIC_BUILD}
        baseurl={BASE_URL}
        renderers={RENDERERS}
        top={MASTHEAD_HEIGHT}
        head={<style dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />}
        lang={htmlLang(options as any)}
        dir={htmlDir(options as any)}
        bodyClassName="qb-body"
        defaultColorScheme={scheme}
      >
        <SkipTo targets={[{ id: 'skip-to-article', title: 'Skip to the text' }]} />
        <Outlet />
      </Document>
    </SearchFactoryProvider>
  );
}
