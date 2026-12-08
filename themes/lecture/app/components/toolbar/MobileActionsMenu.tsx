import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { EllipsisVertical } from 'lucide-react';
import { Tooltip } from '@quantecon/theme-common/components/Tooltip';
import { DownloadsButton } from './DownloadButton';
import { LaunchButton } from './LaunchButton';
import { GitHubButton } from './GitHubButton';

export function MobileActionsMenu({ sizeClasses, size }: { sizeClasses: string; size: number }) {
  return (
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
          <DropdownMenu.Arrow className="shadow-md stroke-2 fill-white dark:fill-qepage-dark" />
          {/* Spaced with `gap`, not `space-y`: `space-y` puts a top margin on
              every item that follows one without the `hidden` attribute, so
              an empty first item hidden by `empty:hidden` would still push
              the next one down. A flex item with `display: none` takes no
              gap. */}
          <ul className="mt-0 flex flex-col gap-2">
            {/* Empty when neither the project nor the page declares
                downloads. */}
            <li className="qe-downloads-slot empty:hidden">
              <DownloadsButton size={size} showLabel />
            </li>
            {/* Empty when the site configures no launch. */}
            <li className="qe-launch-slot empty:hidden">
              <LaunchButton size={size} showLabel />
            </li>
            <li>
              <GitHubButton sizeClasses={sizeClasses} showLabel />
            </li>
          </ul>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
