import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { useBaseurl, useProjectManifest, useSiteManifest } from '@myst-theme/providers';
import { pageUrl, siteOrigin } from '@quantecon/theme-common/seo';
import { reportErrorHref } from '~/reportError';
import type { BookOptions } from '~/types';
import { Icon } from './BookShell';

/** A flag on its pole, for reporting an error. */
const FLAG_ICON = 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7';

/**
 * The "Report it" link's href for this page, from the `report_error_url` site
 * option (app/reportError.ts), or undefined when the site sets none.
 *
 * `{url}` is the page's public URL. With `site_url` set it is the URL the
 * canonical link and og:url name (the routes' `meta`): the same `pageUrl` and
 * `siteOrigin`, given the same path, base URL and project, so the server and
 * the browser agree on it. Without one, the server leaves `{url}` empty and
 * the browser fills it in once the page has hydrated, from its own address
 * (origin and path, not the fragment). Done in an effect, the first render
 * matches the server's markup, and the href is complete before a reader can
 * click, middle-click or copy it. Without JavaScript it stays empty.
 */
export function useReportErrorHref(title?: string): string | undefined {
  const config = useSiteManifest();
  const project = useProjectManifest();
  const baseurl = useBaseurl();
  const { pathname } = useLocation();
  const options = ((config as any)?.options ?? {}) as BookOptions;
  const template = options.report_error_url;
  const url = pageUrl({
    origin: siteOrigin(options.site_url, (config as any)?.domains),
    pathname,
    baseurl,
    projectSlug: project?.slug,
    indexSlug: project?.index,
  });
  // The browser's own address, kept with the path it was read on, so a
  // client-side navigation never shows the previous page's for a render.
  const [here, setHere] = useState<{ pathname: string; url: string }>();
  useEffect(() => {
    if (!template || url) return;
    setHere({ pathname, url: `${window.location.origin}${window.location.pathname}` });
  }, [template, url, pathname]);
  return reportErrorHref(template, { url: url ?? (here?.pathname === pathname ? here.url : ''), title });
}

/**
 * The link itself: "Report it", to the book's form in a new tab, as every
 * link off the site opens, with the hidden "(opens in a new tab)" in its name.
 */
function ReportLink({ href }: { href: string }) {
  return (
    <a className="qb-report__link" href={href} target="_blank" rel="noreferrer">
      Report it<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/**
 * The box at the end of a chapter, before the previous and next links, and at
 * the end of the contents page: a flag, "Spotted an error on this page?
 * Report it", and under it, smaller, what the link does. Nothing without the
 * `report_error_url` option.
 */
export function ReportErrorBox({ title }: { title?: string }) {
  const href = useReportErrorHref(title);
  if (!href) return null;
  return (
    <div className="qb-report">
      <Icon className="qb-report__icon" d={FLAG_ICON} />
      <div>
        <p className="qb-report__line">
          Spotted an error on this page? <ReportLink href={href} />
        </p>
        <p className="qb-report__note">Opens a form with this page already filled in.</p>
      </div>
    </div>
  );
}

/**
 * The cover's one quiet line, "Spotted an error? Report it", with the cover's
 * URL and the book's title. Nothing without the `report_error_url` option.
 */
export function ReportErrorLine({ title }: { title?: string }) {
  const href = useReportErrorHref(title);
  if (!href) return null;
  return (
    <p className="qb-report-line">
      Spotted an error? <ReportLink href={href} />
    </p>
  );
}
