import type { Ref } from 'react';
import { getProject } from '@myst-theme/common';
import { useLinkProvider, useSiteManifest } from '@myst-theme/providers';
import { Search } from '@quantecon/theme-common/components/Search';
import { brandOf } from '~/title';
import { StatusChip } from './StatusChip';
import { ThemeToggle } from './ThemeToggle';

/**
 * The sticky header's height in px: `--qm-header-h` (3.5rem) at the default
 * 16px root. The shared Document takes it as `top` (the scroll padding under
 * the header, and where the search dialog opens), and the outline's
 * observer as its top margin.
 */
export const HEADER_HEIGHT = 56;

/** The id of the contents rail, which the menu button controls. */
export const CONTENTS_ID = 'qm-contents';

/** The brand's mark: two overlapping rounded squares, in the accent. */
function Mark() {
  return (
    <svg className="qm-brand__mark" viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="14" height="14" rx="3.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <rect x="10" y="10" width="14" height="14" rx="3.5" fill="currentColor" />
    </svg>
  );
}

/**
 * The header: the menu button (shown when the contents rail is a drawer),
 * the brand linking to the index, the "In development" chip when the
 * site's `noindex` option covers every page, then search and the colour
 * toggle.
 */
export function Header({
  menuOpen,
  onMenu,
  menuButtonRef,
}: {
  menuOpen: boolean;
  onMenu: () => void;
  menuButtonRef: Ref<HTMLButtonElement>;
}) {
  const config = useSiteManifest();
  const Link = useLinkProvider();
  const { org, name } = brandOf(getProject(config)?.title ?? config?.title);
  return (
    <header className="qm-header">
      <div className="qm-header__inner">
        <button
          ref={menuButtonRef}
          type="button"
          className="qm-header-button qm-menu-button"
          aria-controls={CONTENTS_ID}
          aria-expanded={menuOpen}
          onClick={onMenu}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path
              d="M2 4h12M2 8h12M2 12h12"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
          <span className="qm-menu-button__label">Contents</span>
        </button>
        {/* A router link: the router adds the base URL. */}
        <Link to="/" className="qm-brand">
          <Mark />
          <span className="qm-brand__text">
            {org && <span className="qm-brand__org">{org}</span>}{' '}
            <span className="qm-brand__name">{name}</span>
          </span>
        </Link>
        <StatusChip place="header" />
        <span className="qm-header__spacer" />
        <div className="qm-search">
          <Search />
        </div>
        <ThemeToggle />
      </div>
    </header>
  );
}
