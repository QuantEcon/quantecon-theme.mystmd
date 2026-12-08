import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { CircleMinus, CirclePlus, type LucideIcon } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Tooltip } from '@quantecon/theme-common/components/Tooltip';
import {
  DEFAULT_FONT_SCALE_STEP,
  LARGEST_FONT_SCALE_STEP,
  getFontScaleStep,
  setFontScaleStep,
  subscribeFontScale,
} from './fontScale';

// Both sets of controls read the one store (see fontScale.ts), so a step taken
// in either shows in the other. The server, and hydration, render the default
// step; the stored one follows straight after.
function useFontScaleStep(): number {
  return useSyncExternalStore(
    subscribeFontScale,
    getFontScaleStep,
    () => DEFAULT_FONT_SCALE_STEP
  );
}

// In the toolbar, at either end of the range the icon is drawn larger and
// fully opaque.
function ScaleIcon({ Icon, atLimit, size }: { Icon: LucideIcon; atLimit: boolean; size: number }) {
  return (
    <Icon
      className={atLimit ? 'opacity-100' : 'opacity-70 hover:scale-110 '}
      width={atLimit ? 1.2 * size : size}
      height={atLimit ? 1.2 * size : size}
    />
  );
}

export function FontScaleListItems({ className, size }: { className: string; size: number }) {
  const step = useFontScaleStep();
  const largest = step === LARGEST_FONT_SCALE_STEP;
  const smallest = step === 0;

  return (
    <>
      <li className={className}>
        <Tooltip label="Increase font size" asChild>
          <button
            onClick={() => setFontScaleStep(step + 1)}
            aria-label="Increase font size"
            className="flex items-center cursor-pointer"
            disabled={largest}
          >
            <ScaleIcon Icon={CirclePlus} atLimit={largest} size={size} />
          </button>
        </Tooltip>
      </li>
      <li className={className}>
        <Tooltip label="Reduce font size" asChild>
          <button
            onClick={() => setFontScaleStep(step - 1)}
            aria-label="Reduce font size"
            className="flex items-center cursor-pointer"
            disabled={smallest}
          >
            <ScaleIcon Icon={CircleMinus} atLimit={smallest} size={size} />
          </button>
        </Tooltip>
      </li>
    </>
  );
}

/**
 * The same two controls as items of the "More actions" menu, below `md`.
 * Menu items, unlike the menu's other entries, so the arrow keys reach them.
 * Choosing one keeps the menu open, so a reader can take a second step. The
 * icons keep one size, so the labels stay aligned with the other entries'; an
 * item at the end of the range is dimmed instead.
 */
export function FontScaleMenuItems({ size }: { size: number }) {
  const step = useFontScaleStep();
  const largest = step === LARGEST_FONT_SCALE_STEP;
  const smallest = step === 0;

  return (
    <>
      <li>
        <DropdownMenu.Item
          className="flex items-center cursor-pointer data-[disabled]:cursor-default data-[disabled]:opacity-50"
          disabled={largest}
          onSelect={(event) => {
            event.preventDefault();
            setFontScaleStep(step + 1);
          }}
        >
          <CirclePlus className="opacity-90" width={size} height={size} />
          <span className="ms-2">Increase font size</span>
        </DropdownMenu.Item>
      </li>
      <li>
        <DropdownMenu.Item
          className="flex items-center cursor-pointer data-[disabled]:cursor-default data-[disabled]:opacity-50"
          disabled={smallest}
          onSelect={(event) => {
            event.preventDefault();
            setFontScaleStep(step - 1);
          }}
        >
          <CircleMinus className="opacity-90" width={size} height={size} />
          <span className="ms-2">Reduce font size</span>
        </DropdownMenu.Item>
      </li>
    </>
  );
}
