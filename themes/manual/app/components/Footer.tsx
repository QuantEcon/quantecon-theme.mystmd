import type { GenericParent } from 'myst-common';
import { getProject } from '@myst-theme/common';
import { useSiteManifest } from '@myst-theme/providers';
import { MyST } from 'myst-to-react';
import { MadeWithMyst } from '@quantecon/theme-common/components/MadeWithMyst';
import { QuantEconLogo } from '@quantecon/theme-common/components/QuantEconLogo';

/**
 * The page footer: the site's `footer` part (template.yml `parts`), which a
 * manual writes in MyST under `site.parts.footer` in its myst.yml, or
 * without one the manual's name; then the theme's credit, "A theme by" and
 * QuantEcon's logo, one link to quantecon.org, and MyST's, "Made with MyST",
 * after a middot (packages/common/components/MadeWithMyst.tsx).
 *
 * The credit leaves the site, so it opens in a new tab, as the theme's
 * other links out of the site and the part's own links do, and says so in
 * its name, "A theme by QuantEcon (opens in a new tab)": the logo is hidden
 * from assistive technology and the rest of the name is text hidden on
 * screen. It has no arrow, which would crowd the logo.
 */
export function Footer({ inert }: { inert?: boolean }) {
  const config = useSiteManifest();
  const part = (config as { parts?: { footer?: { mdast?: GenericParent } } } | undefined)?.parts?.footer?.mdast;
  const title = getProject(config)?.title ?? config?.title;
  return (
    <footer className="qm-footer" inert={inert}>
      <div className="qm-footer__inner">
        <div className="qm-footer__text">{part ? <MyST ast={part} /> : <p>{title}</p>}</div>
        <div className="qm-footer__credits">
          <a className="qm-footer__credit" href="https://quantecon.org" target="_blank" rel="noreferrer">
            <span className="qm-footer__credit-words">A theme by</span>
            <QuantEconLogo />
            <span className="qm-visually-hidden"> QuantEcon (opens in a new tab)</span>
          </a>
          <span className="qm-footer__sep" aria-hidden="true">
            ·
          </span>
          <MadeWithMyst className="qm-footer__myst" />
        </div>
      </div>
    </footer>
  );
}
