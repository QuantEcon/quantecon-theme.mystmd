import type { LinksFunction, MetaArgs } from 'react-router';
// Stylesheets are imported for their side effect, not as URLs for `links()`:
// Vite then lists them as this route's CSS, which the static renderer re-bases
// onto the site's BASE_URL. Order is cascade order: the Tailwind bundle (with
// the tokens and the page base), then the self-hosted faces. Vite resolves the
// faces' `url()`s against styles/fonts.css and emits the woff2 files into
// `_assets/`, as it would not for a file Tailwind had inlined.
import '~/styles/app.css';
import '../styles/fonts.css';
import { getConfig } from '@quantecon/theme-common/backend/loaders.server';
import type { SiteLoader } from '@myst-theme/common';
import {
  responseNoSite,
  getMetaTagsForSite,
  ContentReload,
  renderers as defaultRenderers,
} from '@myst-theme/site';
import { Outlet, useLoaderData } from 'react-router';
import { Document } from '@quantecon/theme-common/components/Document';
import { normaliseColorScheme } from '@quantecon/theme-common/colorScheme';
import { normalizeBaseurl } from '@quantecon/theme-common/seo';
import { ThemeToggle } from './components/ThemeToggle';
import type { ManualOptions } from './types';
export { AppErrorBoundary as ErrorBoundary } from '@myst-theme/site';
export { shouldRevalidate } from '@quantecon/theme-common/revalidate';

export function meta({ loaderData }: MetaArgs<typeof loader>) {
  return getMetaTagsForSite({
    // Typed as required; a site without a title has always passed undefined.
    title: loaderData?.config?.title as string,
    description: loaderData?.config?.description,
  });
}

// The root-absolute icon is the fallback for the root ErrorBoundary; the
// shared Document adds the base-aware one after it.
export const links: LinksFunction = () => [{ rel: 'icon', href: '/favicon.ico' }];

export async function loader(): Promise<SiteLoader> {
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
  };
}

export default function App() {
  const { config, CONTENT_CDN_PORT, STATIC_BUILD, BASE_URL } = useLoaderData<SiteLoader>();
  const options: ManualOptions = (config as any)?.options ?? {};
  // Light unless the site's `default_color_scheme` says otherwise, whatever
  // the OS prefers; the reader's own choice wins over both.
  const scheme = options.default_color_scheme
    ? normaliseColorScheme(options.default_color_scheme)
    : 'light';
  return (
    <Document
      config={config}
      scripts={STATIC_BUILD ? undefined : <ContentReload port={CONTENT_CDN_PORT} />}
      staticBuild={STATIC_BUILD}
      baseurl={BASE_URL}
      renderers={defaultRenderers}
      bodyClassName="qm-body"
      defaultColorScheme={scheme}
    >
      <div className="qm-theme-bar">
        <ThemeToggle />
      </div>
      <Outlet />
    </Document>
  );
}
