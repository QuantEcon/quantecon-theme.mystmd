import { useLayoutEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router';
import { useSiteManifest } from '@myst-theme/providers';
import type { SiteManifest } from 'myst-config';
import type { TemplateOptions } from '~/types';
import { TOC_POPOVER_ID } from './contentsDrawer';

/**
 * The `persistent_sidebar` site option: the contents drawer remembers whether
 * the reader left it open and, on viewports wide enough that it covers none of
 * the reading column, reopens on the next page and stays open while they work
 * in the article. Narrower viewports keep the default drawer: it loads closed
 * and is light-dismissed, whatever is stored. Without the option none of this
 * runs and nothing is stored.
 */

/** Where the reader's choice is kept: `"open"` or `"closed"`. */
export const PERSISTENT_DRAWER_STORAGE_KEY = 'quantecon:sidebar';

/**
 * From this width the open drawer clears the body column, measured on both
 * sides (LTR and RTL). From `lg` to `2xl` the drawer is 15.625rem (250px), and
 * from `xl` (1280px) to 1328px the `simple-xl` grid (tailwind.config.js) starts
 * the body column 1064px short of the viewport's width, so the two meet at
 * 1314px. Wider, the gap only grows: at `2xl` the drawer widens to 350px with
 * the column already at 368px. Measured at the default font size: at the
 * toolbar's larger step the rem-sized drawer is 275px (385px from `2xl`), and
 * covers up to 30px of the column from 1314px to 1349px and up to 17px from
 * 1536px to 1569px. Re-measure if either width or the grid changes.
 */
export const PERSISTENT_DRAWER_QUERY = '(min-width: 1314px)';

/**
 * Runs inline, straight after the drawer's markup, so that on a wide viewport
 * the drawer is in its persistent mode, and open if the reader left it open,
 * on the first paint rather than at hydration. `popover="manual"` drops light
 * dismiss; the entry slide is finished at once, so a restored drawer looks as
 * if it never closed. Any failure, storage included, leaves it closed.
 */
export const PERSISTENT_DRAWER_SCRIPT = `(function(){try{var d=document.getElementById(${JSON.stringify(TOC_POPOVER_ID)});if(!d||typeof d.showPopover!=="function"||!window.matchMedia(${JSON.stringify(PERSISTENT_DRAWER_QUERY)}).matches)return;d.setAttribute("popover","manual");if(window.localStorage.getItem(${JSON.stringify(PERSISTENT_DRAWER_STORAGE_KEY)})!=="open")return;d.showPopover();d.getAnimations().forEach(function(a){a.finish()})}catch(e){}})()`;

function readStored(): string | null {
  try {
    return window.localStorage.getItem(PERSISTENT_DRAWER_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(state: string) {
  try {
    window.localStorage.setItem(PERSISTENT_DRAWER_STORAGE_KEY, state);
  } catch {
    // Not kept: the next page loads with the drawer closed.
  }
}

/** Opens the drawer without its entry slide. */
function showAtRest(drawer: HTMLElement) {
  drawer.showPopover();
  drawer.getAnimations().forEach((animation) => animation.finish());
}

const subscribeNever = () => () => {};

/**
 * Keeps the drawer's mode in step with the viewport, stores the reader's
 * choice, restores it on every page, and closes a persistent drawer on Escape.
 *
 * Returns whether the drawer renders the inline script: with the option set,
 * on the server and while hydrating. A drawer mounted later renders none: the
 * browser would not run a script React inserts, and React warns about one in
 * development. The layout effect below restores that drawer instead.
 */
export function usePersistentDrawer(): boolean {
  const options = (useSiteManifest() as SiteManifest & TemplateOptions)?.options;
  const enabled = options?.persistent_sidebar === true;
  const { pathname } = useLocation();
  // The server snapshot is used on the server and while hydrating. Without the
  // option both snapshots are false, so hydration costs no second render.
  const restoreScript = useSyncExternalStore(
    subscribeNever,
    () => false,
    () => enabled
  );

  // A layout effect, so a drawer mounted on client-side navigation is restored
  // before it is painted. Run again on every page, not only on mount: between
  // two pages of the same route the drawer stays mounted, and one that search
  // closed is reopened on the page the reader picks.
  useLayoutEffect(() => {
    if (!enabled) return;
    const drawer = document.getElementById(TOC_POPOVER_ID);
    if (!drawer || typeof drawer.showPopover !== 'function') return;
    const wide = window.matchMedia(PERSISTENT_DRAWER_QUERY);
    const isOpen = () => drawer.matches(':popover-open');

    // Set while the theme, not the reader, opens or closes the drawer, so the
    // toggle events that fire meanwhile are not stored.
    let quiet = false;
    const quietly = (change: () => void) => {
      quiet = true;
      try {
        change();
      } finally {
        quiet = false;
      }
    };

    // Changing `popover` between states closes an open popover; reopen it, so
    // that resizing across the width changes the mode but not the drawer.
    const applyMode = () => {
      const mode = wide.matches ? 'manual' : 'auto';
      if (drawer.getAttribute('popover') === mode) return;
      const wasOpen = isOpen();
      quietly(() => {
        drawer.setAttribute('popover', mode);
        if (wasOpen) showAtRest(drawer);
      });
    };

    applyMode();
    if (wide.matches && !isOpen() && readStored() === 'open') {
      quietly(() => showAtRest(drawer));
    }

    // A dialog opening closes the drawer (useCloseOnDialogOpen in
    // ContentsSidebar.tsx). That is not the reader closing it, so it is not
    // stored: a reader who leaves through search finds it open on arrival.
    const onBeforeToggle = (event: ToggleEvent) => {
      if (quiet || document.querySelector('[role="dialog"]')) return;
      writeStored(event.newState);
    };

    // The browser gives Escape only to `popover="auto"`. Left alone when
    // something else, an open menu say, has already handled the key. Nor does
    // the browser return focus from a manual popover, so focus in the drawer
    // would drop to <body> as it closes: move it to the toggle.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (drawer.getAttribute('popover') !== 'manual' || !isOpen()) return;
      const hadFocus = drawer.contains(document.activeElement);
      drawer.hidePopover();
      if (hadFocus) {
        document.querySelector<HTMLElement>(`[popovertarget="${TOC_POPOVER_ID}"]`)?.focus();
      }
    };

    drawer.addEventListener('beforetoggle', onBeforeToggle);
    document.addEventListener('keydown', onKeyDown);
    wide.addEventListener('change', applyMode);
    return () => {
      drawer.removeEventListener('beforetoggle', onBeforeToggle);
      document.removeEventListener('keydown', onKeyDown);
      wide.removeEventListener('change', applyMode);
    };
  }, [enabled, pathname]);

  return restoreScript;
}
