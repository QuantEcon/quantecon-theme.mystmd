import { useBaseurl, useSiteManifest } from '@myst-theme/providers';
import { noindexCoversSite } from '~/noindex';
import type { ManualOptions } from '~/types';

/** The chip's tooltip. */
export const STATUS_TITLE = 'This manual is being developed. Pages change as the process settles.';

/**
 * The "In development" chip, on a site whose `noindex` option keeps every
 * page out of search engines (`noindexCoversSite` in app/noindex.ts), and
 * nothing on any other site. It is drawn in two places, and the stylesheet
 * shows one of them at a time (styles/shell.css): after the brand in the
 * header from 900px wide, and at the top of the main column below that,
 * where the header has no room for it.
 */
export function StatusChip({ place }: { place: 'header' | 'main' }) {
  const config = useSiteManifest();
  const baseurl = useBaseurl();
  const options: ManualOptions = (config as any)?.options ?? {};
  if (!noindexCoversSite(options.noindex, baseurl)) return null;
  return (
    <span className={`qm-status-chip qm-status-chip--${place}`} title={STATUS_TITLE}>
      In development
    </span>
  );
}
