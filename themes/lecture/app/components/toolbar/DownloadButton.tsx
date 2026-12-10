import { useProjectManifest } from '@myst-theme/providers';
import { triggerDirectDownload } from '@myst-theme/frontmatter';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { CloudDownload } from 'lucide-react';
import type { SiteAction, SiteExport } from 'myst-config';
import { usePage } from '@quantecon/theme-common/components/PageProvider';
import { Tooltip } from '@quantecon/theme-common/components/Tooltip';

/** The page's downloads: the project's, then the page's own. */
export function useDownloads(): SiteAction[] {
  const project = useProjectManifest();
  const page = usePage();
  return [...(project?.downloads ?? []), ...(page?.frontmatter?.downloads ?? [])];
}

/** Fetches a download and hands it to the browser as a file. */
export async function downloadFile(d: SiteExport | SiteAction) {
  const fallback =
    (d as SiteAction).title?.replace(/\s/g, '_') ?? `download${d.format ? `.${d.format}` : ''}`;
  await triggerDirectDownload(d.url, d.filename ?? fallback);
}

/**
 * The panel that lists the downloads, as wide as `width` says: the toolbar's
 * dropdown here (`downloadsPanelClassName`), and the sub-menu in
 * MobileActionsMenu.
 */
export const downloadsPanelClassNameWith = (width: string) => `
  cursor-pointer ${width} rounded-md bg-white
  dark:bg-qepage-dark shadow-md dark:shadow-sm dark:shadow-white/20
  p-2 space-y-1 z-10
  text-qetext-light dark:text-qetext-dark
  will-change-[opacity,transform] data-[side=bottom]:animate-slideUpAndFade data-[side=left]:animate-slideRightAndFade data-[side=right]:animate-slideLeftAndFade data-[side=top]:animate-slideDownAndFade
  `;

/** The toolbar's dropdown: as wide as its longest title, on one line. */
export const downloadsPanelClassName = downloadsPanelClassNameWith('min-w-max');

/**
 * One download. With `wrap`, a long title runs onto more lines, 17px apart,
 * and a one-line row is as tall as the others, 25px. Keyboard focus shows in
 * the menu rows' blue ring: the highlight tint alone is under 3:1.
 */
export function DownloadItem({
  children,
  onSelect,
  wrap = false,
}: React.PropsWithChildren<{ onSelect?: (event: Event) => void; wrap?: boolean }>) {
  return (
    <DropdownMenu.Item
      className={`
        group relative flex ${wrap ? 'min-h-[25px] py-[4px]' : 'h-[25px]'} select-none items-center justify-start 
        rounded-[3px] px-[10px] ${wrap ? 'leading-[17px]' : 'leading-none'} 
        text-sm text-qetext-light dark:text-qetext-dark 
        outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-qeborder-blue/20 dark:data-[highlighted]:bg-qeborder-blue/80 data-[highlighted]:text-qetext-light data-[disabled]:text-opacity-50 
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-qeborder-blue
      `}
      onSelect={onSelect}
    >
      {children}
    </DropdownMenu.Item>
  );
}

/** The toolbar's Downloads control, from `md` up; below it, MobileActionsMenu. */
export function DownloadsButton({ size }: { size: number }) {
  const downloads = useDownloads();
  // Nothing to download, no control, as LaunchButton does: a trigger here
  // would open an empty menu. The toolbar hides the slot this leaves empty
  // with `empty:hidden`; "More actions" leaves its Downloads row out itself.
  if (downloads.length === 0) return null;

  return (
    <DropdownMenu.Root>
      <Tooltip label="Downloads" asChild>
        <DropdownMenu.Trigger
          aria-label="Downloads"
          className="flex items-center cursor-pointer"
        >
          <CloudDownload className="opacity-90 hover:scale-110" width={size} height={size} />
        </DropdownMenu.Trigger>
      </Tooltip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={5} className={downloadsPanelClassName}>
          <DropdownMenu.Arrow className="shadow-md stroke-2 fill-white dark:fill-qepage-dark" />
          {downloads.map((d, i) => (
            <DownloadItem key={`${i}-${d.url}`} onSelect={() => downloadFile(d)}>
              {d.title}
            </DownloadItem>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
