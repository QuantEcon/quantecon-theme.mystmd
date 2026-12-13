import type { MetaArgs } from 'react-router';
// Stylesheets are imported for their side effect, not as URLs for `links()`:
// Vite then lists them as this route's CSS, which the static renderer re-bases
// onto the site's BASE_URL. Order is cascade order: the Tailwind bundle (with
// the tokens and the page base), then the self-hosted faces, then KaTeX's
// stylesheet and fonts (packages/common/katex.ts), last. Vite resolves the
// faces' `url()`s against styles/fonts.css and emits the woff2 files into
// `_assets/`, as it would not for a file Tailwind had inlined.
import '~/styles/app.css';
import '../styles/fonts.css';
import '@quantecon/theme-common/katex';
import { getConfig, getPage } from '@quantecon/theme-common/backend/loaders.server';
import { getProject } from '@myst-theme/common';
import {
  responseNoSite,
  getMetaTagsForSite,
  ContentReload,
  renderers as defaultRenderers,
} from '@myst-theme/site';
import { createSearch as createMiniSearch } from '@myst-theme/search-minisearch';
import { OUTPUT_RENDERERS } from '@myst-theme/jupyter';
import { mergeRenderers, SearchFactoryProvider, type NodeRenderers } from '@myst-theme/providers';
import { SEARCH_ATTRIBUTES_ORDERED, type ISearch, type MystSearchIndex } from '@myst-theme/search';
import { Outlet, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { useCallback } from 'react';
import { Document } from '@quantecon/theme-common/components/Document';
import { normalizeBaseurl } from '@quantecon/theme-common/seo';
import { siteColorScheme } from './colorScheme';
import { HEADER_HEIGHT } from './components/Header';
import { MANUAL_RENDERERS } from './renderers';
import { pageName } from './title';
import type { ManualOptions, ManualSiteLoader } from './types';
import { ErrorBoundary as SharedErrorBoundary } from '@quantecon/theme-common/components/ErrorBoundary';
export { shouldRevalidate } from '@quantecon/theme-common/revalidate';

export function meta({ loaderData }: MetaArgs<typeof loader>) {
  return getMetaTagsForSite({
    // Typed as required; a site without a title has always passed undefined.
    title: loaderData?.config?.title as string,
    description: loaderData?.config?.description,
  });
}

// A notebook cell's outputs are drawn by @myst-theme/jupyter's output
// renderers, as in the lecture and book themes, and the manual's own
// (app/renderers.tsx: each output, in its frame, through
// app/components/Output.tsx). Its notebook-block renderers are left out:
// they add the run and clear controls of live compute, which a manual does
// not have.
const RENDERERS: NodeRenderers = mergeRenderers([defaultRenderers, OUTPUT_RENDERERS, MANUAL_RENDERERS]);

export async function loader({ request }: LoaderFunctionArgs): Promise<ManualSiteLoader> {
  const baseURL = normalizeBaseurl(process.env.BASE_URL);
  const config = await getConfig().catch(() => null);
  if (!config) throw responseNoSite();
  // The site manifest names every page but the index, which the contents
  // rail and the previous link name too: read its name from the page.
  const index = getProject(config)?.index;
  const indexPage = index ? await getPage(request, { slug: index }).catch(() => null) : null;
  return {
    config,
    CONTENT_CDN_PORT: process.env.CONTENT_CDN_PORT ?? 3100,
    // Fixed at build time: true only in the pre-renderer (renderer.ts), which
    // `npm run build:renderer` builds with VITE_BUILD_HTML set.
    STATIC_BUILD: !!import.meta.env.VITE_BUILD_HTML,
    BASE_URL: baseURL,
    INDEX_TITLE: pageName(indexPage?.frontmatter) || undefined,
  };
}

// The site's search index (`/myst.search.json`), searched in the browser with
// MiniSearch, as the book theme does.
function createSearch(index: MystSearchIndex): ISearch {
  return createMiniSearch(index.records, {
    fields: SEARCH_ATTRIBUTES_ORDERED as any as string[],
    storeFields: ['hierarchy', 'content', 'url', 'type', 'id', 'position'],
    idField: 'id',
    searchOptions: { fuzzy: 0.2, prefix: true },
  });
}

export default function App() {
  const { config, CONTENT_CDN_PORT, STATIC_BUILD, BASE_URL } = useLoaderData<ManualSiteLoader>();
  const searchFactory = useCallback((index: MystSearchIndex) => createSearch(index), []);
  const options: ManualOptions = (config as any)?.options ?? {};
  // Light unless the site's `default_color_scheme` says otherwise, whatever
  // the OS prefers; the reader's own choice wins over both.
  const scheme = siteColorScheme(options.default_color_scheme);
  // The page shell (skip link, header, rail, outline, footer) is drawn by
  // each page route (app/components/Shell.tsx), which knows the page.
  return (
    <SearchFactoryProvider factory={searchFactory}>
      <Document
        config={config}
        scripts={STATIC_BUILD ? undefined : <ContentReload port={CONTENT_CDN_PORT} />}
        staticBuild={STATIC_BUILD}
        baseurl={BASE_URL}
        renderers={RENDERERS}
        top={HEADER_HEIGHT}
        bodyClassName="qm-body"
        defaultColorScheme={scheme}
      >
        <Outlet />
      </Document>
    </SearchFactoryProvider>
  );
}

// Upstream's error page, in the shared Document so its head links carry the
// base URL, and in the manual's default colour scheme, light unless the site
// says otherwise, as App above.
export function ErrorBoundary() {
  return <SharedErrorBoundary fallbackColorScheme="light" />;
}
