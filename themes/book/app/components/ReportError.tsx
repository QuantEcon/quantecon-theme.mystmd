import React, { useEffect, useState } from 'react';
import { useBaseurl, useProjectManifest, useSiteManifest } from '@myst-theme/providers';
import { pageUrl, siteOrigin } from '@quantecon/theme-common/seo';
import { pagePath, reportErrorHref } from '~/reportError';
import type { BookOptions } from '~/types';
import { Icon } from './BookShell';

/** A flag on its pole, for reporting an error. */
const FLAG_ICON = 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7';

/**
 * The "Report it" link's href for the page with this slug, from the
 * `report_error_url` site option (app/reportError.ts), or undefined when the
 * site sets none.
 *
 * `{url}` is the page's public URL, in the canonical link's shape: `pageUrl`,
 * as the routes' `meta` calls it, given the page's own path (`pagePath`), the
 * base URL and the project. The origin is `site_url`'s (`siteOrigin`, as the
 * canonical link takes it). Without `site_url` it is the browser's, read once
 * the page has hydrated: the server leaves `{url}` empty, and so does the
 * first render in the browser, which then matches the server's markup; the
 * effect completes the href before a reader can click, middle-click or copy
 * it. Without JavaScript it stays empty. Either way a page has one URL,
 * whichever address the reader arrived at.
 */
export function useReportErrorHref(title?: string, slug?: string): string | undefined {
  const config = useSiteManifest();
  const project = useProjectManifest();
  const baseurl = useBaseurl();
  const options = ((config as any)?.options ?? {}) as BookOptions;
  const template = options.report_error_url;
  const siteUrlOrigin = siteOrigin(options.site_url, (config as any)?.domains);
  const [browserOrigin, setBrowserOrigin] = useState<string>();
  useEffect(() => {
    if (template && !siteUrlOrigin) setBrowserOrigin(window.location.origin);
  }, [template, siteUrlOrigin]);
  const url = pageUrl({
    origin: siteUrlOrigin ?? browserOrigin,
    pathname: pagePath(slug, project?.slug),
    baseurl,
    projectSlug: project?.slug,
    indexSlug: project?.index,
  });
  return reportErrorHref(template, { url, title });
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
export function ReportErrorBox({ title, slug }: { title?: string; slug?: string }) {
  const href = useReportErrorHref(title, slug);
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
export function ReportErrorLine({ title, slug }: { title?: string; slug?: string }) {
  const href = useReportErrorHref(title, slug);
  if (!href) return null;
  return (
    <p className="qb-report-line">
      Spotted an error? <ReportLink href={href} />
    </p>
  );
}
