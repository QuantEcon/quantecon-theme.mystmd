import classNames from 'classnames';
import { LoadingBar } from '@myst-theme/site';
import { Search } from '@quantecon/theme-common/components/Search';
import { House } from 'lucide-react';
import { SidebarToggle } from './SidebarToggle';
import { QuantEconButton } from './QuantEconButton';
import { ThemeButton } from './ThemeButton';
import { DownloadsButton } from './DownloadButton';
import { usePrintInLight } from '@quantecon/theme-common/print';
import { PrintButton } from './PrintButton';
import { GitHubButton } from './GitHubButton';
import { LaunchButton } from './LaunchButton';
import { FullScreenButton } from './FullscreenButton';
import { FontScaleListItems } from './FontScaleListItems';
import { Tooltip } from '@quantecon/theme-common/components/Tooltip';
import { OUTLINE_SLOT_ID } from '../OutlineMenu';
import { MobileActionsMenu } from './MobileActionsMenu';
import { LanguageSwitcher } from '@quantecon/theme-common/components/LanguageSwitcher';
import { useLinkProvider } from '@myst-theme/providers';

/**
 * The fixed header toolbar. `hideToc` and `hideSearch` (the `hide_toc` and
 * `hide_search` options) leave out the contents-drawer toggle and the search
 * control, each with its list item, so neither leaves a gap in the row.
 */
export function Toolbar({
  hideToc,
  hideSearch,
}: {
  hideToc?: boolean;
  hideSearch?: boolean;
}) {
  const Link = useLinkProvider();
  usePrintInLight();
  const iconSize = 20;
  return (
    <div
      className={classNames(
        'qe-toolbar',
        'fixed top-0 left-0 right-0 z-[2] flex items-center justify-between h-[50px] px-3 lg:px-6',
        'bg-qetoolbar-light dark:bg-qetoolbar-dark',
        'border-b-[1px] border-qetoolbar-border'
      )}
    >
      {/*
        Gap and container padding widen at `lg`, not `md`. The full desktop
        control set switches on at `md`, and at 20px spacing it does not fit
        between 768px and ~856px — the last icons get pushed off the right
        edge. Keep the tighter spacing for that band when adding controls here.
        On the narrowest phones it tightens again: below 390px a 12px gap
        leaves no room for every phone control at the larger font size, which
        scales the gaps.

        `gap-x-*`, not `space-x-*`: the latter is a physical `margin-left` on
        every item after the first, which a right-to-left edition does not
        mirror, so the first two icons touch and the margin lands on the
        outer edge. `gap` is direction-neutral. An empty <li> still takes a
        gap, hence the `empty:hidden` on the slots that may render nothing.
      */}
      <ul className="flex items-center w-full gap-x-2 min-[390px]:gap-x-3 lg:gap-x-5 text-qetext-light dark:text-qetext-dark">
        {!hideToc && (
          <li>
            <SidebarToggle />
          </li>
        )}
        <li>
          <Tooltip label="Home" asChild>
            <Link to="/" aria-label="Home">
              <House className="opacity-90 hover:scale-110" width={iconSize} height={iconSize} />
            </Link>
          </Tooltip>
        </li>
        {/*
          `shrink-0` is load-bearing: the logo has a pinned height and an auto
          width, and preflight's `max-width: 100%` lets it clamp to a shrinking
          flex item, distorting the aspect ratio. The row's flexible space is
          the spacer below, not this.
        */}
        <li className="shrink-0">
          <QuantEconButton />
        </li>
        {/* Portal target for the "On this page" button (see OutlineMenu), for
            the widths where the outline's margin column is hidden: that column
            is `hidden xl:block` in styles/app.css, so keep `xl` in step.
            `empty:hidden` keeps it from adding a gap on a page with no
            sections. `min-w-0` from `md`, where the button has its label: if
            the row runs out of room, the label is cut short rather than the
            icons at the far end pushed off. */}
        <li id={OUTLINE_SLOT_ID} className="flex items-center md:min-w-0 empty:hidden xl:hidden" />
        <li className="flex-grow" />
        {!hideSearch && (
          <li>
            <Search />
          </li>
        )}
        <li className="hidden md:block">
          <FullScreenButton size={iconSize} />
        </li>
        <FontScaleListItems className="hidden md:block" size={iconSize} />
        {/* Separator between the view controls and the actions cluster; scaled
            down in the narrow desktop band for the same reason as the gap. */}
        <li className="flex items-center md:pe-4 lg:pe-[36px]">
          <ThemeButton className="w-5 h-5 opacity-60" />
        </li>
        {/* Empty when neither the project nor the page declares downloads.
            `empty:hidden` (`.class:empty`, which outranks `md:block` on
            specificity) keeps it from taking a gap, as on the launch slot. */}
        <li className="qe-downloads-slot hidden md:block empty:hidden">
          <DownloadsButton size={iconSize} />
        </li>
        {/* `qe-print-slot`: hidden without JavaScript (styles/app.css). */}
        <li className="qe-print-slot hidden md:block">
          <PrintButton size={iconSize} />
        </li>
        {/* Portal target for the live-compute toggle (see ComputeToolbarSlot).
            `empty:hidden` keeps it from adding a gap on non-notebook pages. */}
        <li id="qe-compute-slot" className="hidden md:flex items-center empty:hidden" />
        {/* Launch is opt-in, so this slot is empty on any site that configures
            no notebook repository or service. `empty:hidden` (`.class:empty`,
            which outranks `md:block` on specificity) keeps it from taking a
            gap there, as the compute and language slots do. */}
        <li className="qe-launch-slot hidden md:block empty:hidden">
          <LaunchButton size={iconSize} />
        </li>
        <li className="hidden md:block">
          <GitHubButton sizeClasses="w-5 h-5" />
        </li>
        {/* Language switcher: far end of the toolbar, and at every width -- it
            is the one action a reader of a translated edition reaches for, so
            it stays out of the overflow menu. Renders nothing unless two or
            more editions are configured, and `empty:hidden` keeps the wrapper
            from taking a gap when it does not -- every single-edition site
            would otherwise carry dead space here. */}
        <li className="qe-language-slot flex items-center empty:hidden">
          <LanguageSwitcher size={iconSize} />
        </li>
        {/* Its own list item; on every page, as the font-size steps are. */}
        <MobileActionsMenu className="block md:hidden" sizeClasses="w-5 h-5" size={iconSize} />
      </ul>
      <LoadingBar />
    </div>
  );
}
