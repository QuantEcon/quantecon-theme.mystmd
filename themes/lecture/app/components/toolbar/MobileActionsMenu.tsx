import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { CirclePlay, CloudDownload, EllipsisVertical, FileDown } from 'lucide-react';
import classNames from 'classnames';
import type { SiteAction } from 'myst-config';
import { usePage } from '@quantecon/theme-common/components/PageProvider';
import { Tooltip } from '@quantecon/theme-common/components/Tooltip';
import {
  DownloadItem,
  downloadFile,
  downloadsPanelClassNameWith,
  useDownloads,
} from './DownloadButton';
import { useLaunchUrl } from './LaunchButton';
import { GitHubLogo } from './GitHubButton';
import { FontScaleMenuItems } from './FontScaleListItems';

/**
 * One row of the menu. The focus ring is the toolbar toggle's (styles/app.css):
 * Radix moves focus from row to row, and `:focus-visible` shows it to keyboard
 * users only, so a row looks as it did to anyone using a pointer.
 */
const rowClassName = classNames(
  'flex items-center cursor-pointer rounded-[2px] outline-none',
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-qeborder-blue'
);

/**
 * What the menu holds besides the font-size steps: the page's downloads, its
 * launch URL and its edit URL. Each row is left out without its own.
 */
function useMoreActions() {
  return {
    downloads: useDownloads(),
    launchUrl: useLaunchUrl(),
    editUrl: usePage()?.frontmatter?.edit_url ?? null,
  };
}

/**
 * The downloads, a list of their own, as a sub-menu: the row opens it with
 * Enter, Space or the right arrow, the left arrow comes back, and Escape
 * closes the whole menu. A sub-menu keeps this menu as short as it was however
 * many downloads a page has, and its panel is the toolbar dropdown's. No row
 * when the page has no downloads: an empty sub-menu would be a menu with
 * nothing in it.
 *
 * Radix places a sub-menu beside its row, on the other side if that has more
 * room, but never moves it across the screen. This menu sits at one edge of
 * the screen (the right, or the left on a right-to-left page), so on a phone a
 * long title would push the panel past the other, out of reach. So the panel
 * is no wider than the room Radix measures on its side, which it sets as
 * `--radix-dropdown-menu-content-available-width`, and a title that does not
 * fit wraps.
 */
function DownloadsSubmenu({ size, downloads }: { size: number; downloads: SiteAction[] }) {
  if (downloads.length === 0) return null;
  return (
    <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger className={rowClassName}>
        <CloudDownload className="opacity-90 hover:scale-110" width={size} height={size} />
        <span className="ms-2">Downloads</span>
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        {/* Clear of the menu's 16px padding by the 5px the other panels keep
            from their trigger, and level with the row. */}
        <DropdownMenu.SubContent
          sideOffset={21}
          alignOffset={-8}
          className={downloadsPanelClassNameWith(
            'w-max max-w-[var(--radix-dropdown-menu-content-available-width)]'
          )}
        >
          <DropdownMenu.Arrow
            aria-hidden
            className="shadow-md stroke-2 fill-white dark:fill-qepage-dark"
          />
          {downloads.map((d, i) => (
            <DownloadItem key={`${i}-${d.url}`} wrap onSelect={() => downloadFile(d)}>
              {d.title}
            </DownloadItem>
          ))}
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}

function LaunchMenuItem({ size, href }: { size: number; href: string | null }) {
  if (!href) return null;
  return (
    <DropdownMenu.Item asChild className={rowClassName}>
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Launch notebook">
        <CirclePlay className="opacity-90 hover:scale-110" width={size} height={size} />
        <span className="ms-2">Launch</span>
      </a>
    </DropdownMenu.Item>
  );
}

/**
 * "Download PDF", the toolbar's button from `md` up (PrintButton.tsx): it
 * prints the page, and the browser's print dialog saves it as a PDF. On every
 * page, since it needs nothing from the project.
 */
function PrintMenuItem({ size }: { size: number }) {
  return (
    <DropdownMenu.Item className={rowClassName} onSelect={() => window.print()}>
      <FileDown className="opacity-90 hover:scale-110" width={size} height={size} />
      <span className="ms-2">Download PDF</span>
    </DropdownMenu.Item>
  );
}

/** No row without an edit URL: there would be nothing to open. */
function EditMenuItem({ sizeClasses, editUrl }: { sizeClasses: string; editUrl: string | null }) {
  if (!editUrl) return null;
  return (
    // As tall as the icon, as the GitHub button's box was, which keeps the
    // menu's height; the row's text overhangs into the padding below.
    <div role="none" className="h-5">
      <DropdownMenu.Item asChild className={rowClassName}>
        <a href={editUrl} aria-label="Edit on GitHub">
          <GitHubLogo alt="" className={classNames('opacity-90 hover:scale-110', sizeClasses)} />
          <span className="ms-2">Edit</span>
        </a>
      </DropdownMenu.Item>
    </div>
  );
}

/**
 * Below `md`, the toolbar's Downloads, Launch, Download PDF and GitHub
 * controls move into this menu.
 *
 * Every entry is a Radix menu item: Radix takes Tab inside the menu and moves
 * focus only between its own items (arrow keys, Home and End, typeahead), so
 * anything else in it cannot be reached from the keyboard. A link is the item
 * itself (`asChild`), so Enter follows it. Nothing between the menu and its
 * items is a list or a list item, so the menu owns them in the accessibility
 * tree; the wrappers that remain for layout carry `role="none"`, and the
 * decorative arrows `aria-hidden`. An entry that has nothing to do is left
 * out, as Launch always was. The font-size steps, the toolbar's buttons at
 * `md` and up, are always here, so every page has the button.
 *
 * It is the toolbar's list item as well as the menu (`className` is the
 * item's).
 */
export function MobileActionsMenu({
  className,
  sizeClasses,
  size,
}: {
  className?: string;
  sizeClasses: string;
  size: number;
}) {
  const { downloads, launchUrl, editUrl } = useMoreActions();
  return (
    <li className={className}>
      <DropdownMenu.Root>
        <Tooltip label="More actions" asChild>
          <DropdownMenu.Trigger
            aria-label="More actions"
            className="flex items-center cursor-pointer"
          >
            <EllipsisVertical className="opacity-90 hover:scale-110" width={size} height={size} />
          </DropdownMenu.Trigger>
        </Tooltip>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={5}
            className={`
              cursor-pointer min-w-max rounded-md bg-white
              dark:bg-qepage-dark shadow-md dark:shadow-sm dark:shadow-white/20
              p-4 space-y-1 z-10
              text-qetext-light dark:text-qetext-dark
              will-change-[opacity,transform] data-[side=bottom]:animate-slideUpAndFade data-[side=left]:animate-slideRightAndFade data-[side=right]:animate-slideLeftAndFade data-[side=top]:animate-slideDownAndFade
              `}
          >
            {/* The arrow is an <svg>, which Chrome would list as an unnamed
                image among the menu's items. */}
            <DropdownMenu.Arrow
              aria-hidden
              className="shadow-md stroke-2 fill-white dark:fill-qepage-dark"
            />
            <div role="none" className="mt-0 space-y-2">
              <DownloadsSubmenu size={size} downloads={downloads} />
              {/* Empty when the site configures no launch; `empty:hidden` keeps
                  it from taking a row in the menu's spacing. */}
              <div role="none" className="qe-launch-slot empty:hidden">
                <LaunchMenuItem size={size} href={launchUrl} />
              </div>
              <PrintMenuItem size={size} />
              <EditMenuItem sizeClasses={sizeClasses} editUrl={editUrl} />
              <FontScaleMenuItems size={size} className={rowClassName} />
            </div>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </li>
  );
}
