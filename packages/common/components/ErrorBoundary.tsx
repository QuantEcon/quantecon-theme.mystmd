import type { SiteLoader } from '@myst-theme/common';
import { Error404, ErrorUnhandled } from '@myst-theme/site';
import { isRouteErrorResponse, useRouteError, useRouteLoaderData } from 'react-router';
import type { DefaultColorScheme } from '../colorScheme';
import { normaliseColorScheme } from '../colorScheme';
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
 * src/pages/Root.tsx), with `lang="en"` added to the article: upstream's
 * error text is English whatever the edition's language, so the article says
 * so, and a screen reader reads it as English. The document is the shared one
 * rather than upstream's, so an error page gets the head links every other
 * page gets: the icon and `/myst-theme.css` under the site's base URL, and
 * the edition's `lang` and `dir` on `<html>`. They come from the root
 * loader's data, which is there unless the root loader itself threw (the
 * content server could not be reached); then there is no base URL to add, the
 * icon link is root-absolute, and there is no `/myst-theme.css` link, as the
 * Document explains.
 *
 * Upstream passes `Theme.light`, which seeds its theme hook. On an error page
 * the server renders, that never shows: the blocking loader has already
 * applied the reader's stored choice, or else the system preference, before
 * hydration, and React keeps that class. When the boundary first mounts in
 * the browser instead (a client-side navigation to a page whose loader
 * throws, with no boundary of its own), the hook's first value is applied,
 * and upstream's gave light to a reader with nothing stored, whatever the
 * system preference. This passes nothing, so in both cases the hook starts
 * from the stored choice or else the system preference, as the loader does.
 *
 * A theme whose pages open in a default of their own (the book: light)
 * passes that default as `fallbackColorScheme`, and the boundary resolves the
 * site's `default_color_scheme` against it as the theme's App does, so a root
 * error page opens in the same scheme as every other page of the site.
 */
export function ErrorBoundary({
  fallbackColorScheme,
}: { fallbackColorScheme?: DefaultColorScheme } = {}) {
  const error = useRouteError();
  const data = useRouteLoaderData('root') as SiteLoader | undefined;
  const options = (data?.config?.options ?? {}) as I18nOptions & {
    default_color_scheme?: unknown;
  };
  const defaultColorScheme = fallbackColorScheme
    ? normaliseColorScheme(options.default_color_scheme, fallbackColorScheme)
    : undefined;
  return (
    <Document
      config={data?.config}
      staticBuild={data?.STATIC_BUILD}
      baseurl={data?.BASE_URL}
      lang={htmlLang(options)}
      dir={htmlDir(options)}
      defaultColorScheme={defaultColorScheme}
    >
      <main className="article-grid subgrid-gap col-screen">
        <article className="article" lang="en">
          {isRouteErrorResponse(error) ? <Error404 /> : <ErrorUnhandled error={error} />}
        </article>
      </main>
    </Document>
  );
}
