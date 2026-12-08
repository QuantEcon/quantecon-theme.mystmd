import type { GenericParent } from 'myst-common';
import { getProject } from '@myst-theme/common';
import { useSiteManifest } from '@myst-theme/providers';
import { MyST } from 'myst-to-react';

/**
 * The page footer: the site's `footer` part (template.yml `parts`), which a
 * manual writes in MyST under `site.parts.footer` in its myst.yml. Without
 * one, the manual's name.
 */
export function Footer({ inert }: { inert?: boolean }) {
  const config = useSiteManifest();
  const part = (config as { parts?: { footer?: { mdast?: GenericParent } } } | undefined)?.parts?.footer?.mdast;
  const title = getProject(config)?.title ?? config?.title;
  return (
    <footer className="qm-footer" inert={inert}>
      <div className="qm-footer__inner">{part ? <MyST ast={part} /> : <p>{title}</p>}</div>
    </footer>
  );
}
