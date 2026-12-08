import type { SiteLoader } from '@myst-theme/common';
import { Error404, ErrorUnhandled } from '@myst-theme/site';
import { isRouteErrorResponse, useRouteError, useRouteLoaderData } from 'react-router';
import type { I18nOptions } from '../i18n';
import { htmlDir, htmlLang } from '../i18n';
import { Document } from './Document';

/**
 * The root route's error boundary, for every theme. It renders when the root
 * loader throws (the missing-site response) or when an error reaches the root
 * without a page route's own boundary catching it; a missing page is caught
 * by its route and renders inside the site as usual.
 *
 * The body is upstream's `AppErrorBoundary` (@myst-theme/site,
 * src/pages/Root.tsx), unchanged. The document is the shared one rather than
 * upstream's, so an error page gets the head links every other page gets:
 * the icon and `/myst-theme.css` under the site's base URL, and the
 * edition's `lang` and `dir`. They come from the root loader's data, which
 * is there unless the root loader itself threw; then there is no base URL to
 * add, and the links are root-absolute.
 *
 * Upstream passes `Theme.light`, which seeds its theme hook but never reaches
 * the page: its blocking loader has already applied the reader's stored
 * choice, or else the system preference, before hydration, and React keeps
 * that class. This passes nothing, so the hook starts from the same value
 * the loader applied, and the colours are what they were.
 */
export function ErrorBoundary() {
  const error = useRouteError();
  const data = useRouteLoaderData('root') as SiteLoader | undefined;
  const options = (data?.config?.options ?? {}) as I18nOptions;
  return (
    <Document
      config={data?.config}
      staticBuild={data?.STATIC_BUILD}
      baseurl={data?.BASE_URL}
      lang={htmlLang(options)}
      dir={htmlDir(options)}
    >
      <main className="article-grid subgrid-gap col-screen">
        <article className="article">
          {isRouteErrorResponse(error) ? <Error404 /> : <ErrorUnhandled error={error} />}
        </article>
      </main>
    </Document>
  );
}
