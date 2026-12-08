import type { LinksFunction, MetaArgs } from 'react-router';
// Imported for its side effect, not as a URL for `links()`: Vite then lists it
// as this route's CSS, which the static renderer re-bases onto the site's
// BASE_URL.
import '~/styles/app.css';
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
import { normalizeBaseurl } from '@quantecon/theme-common/seo';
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
  return (
    <Document
      config={config}
      scripts={STATIC_BUILD ? undefined : <ContentReload port={CONTENT_CDN_PORT} />}
      staticBuild={STATIC_BUILD}
      baseurl={BASE_URL}
      renderers={defaultRenderers}
      // Light until the reader chooses otherwise, whatever the OS prefers.
      defaultColorScheme="light"
    >
      <Outlet />
    </Document>
  );
}
