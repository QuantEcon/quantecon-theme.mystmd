import { Tooltip } from '@quantecon/theme-common/components/Tooltip';
import { ChevronDown, List } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';

/** The toolbar's list item the button is portaled into (toolbar/Toolbar.tsx). */
export const OUTLINE_SLOT_ID = 'qe-outline-slot';

const MENU_ID = 'qe-outline-menu';

/** The button's visible label, its accessible name, and the menu's. */
const LABEL = 'On this page';

/**
 * The "On this page" outline below `xl`, where the margin column that holds
 * the panel is hidden: a toolbar button that opens the same list, `children`,
 * as a menu. Each entry carries its heading's id in `data-heading`.
 *
 * `Outline` renders this beside its panel, so one read of the page's headings
 * and one current entry serve both. The button reaches the toolbar, which is
 * mounted outside the page's content, through a portal, as the live-compute
 * toggle does (ComputeToolbarSlot). Client-only for that reason, which is
 * also when it can work: the headings are read from the DOM after mount, and
 * without JavaScript there is no dead button.
 *
 * The slot is `xl:hidden` and the panel's column is `hidden xl:block`, so one
 * breakpoint decides which of the two shows. Nothing here repeats its value:
 * the button having no box is how the menu knows the panel has taken over.
 */
export function OutlineMenu({ children }: { children: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    // Without the Popover API the menu could neither open nor hide, so such a
    // browser gets no button, as it gets no contents drawer.
    if ('popover' in HTMLElement.prototype) setSlot(document.getElementById(OUTLINE_SLOT_ID));
  }, []);
  if (!slot) return null;
  return createPortal(<ButtonAndMenu>{children}</ButtonAndMenu>, slot);
}

/**
 * The menu is a `popover="auto"`, as the contents drawer is: the browser
 * toggles it, closes it on Escape (returning focus to the button) and at a
 * click outside, closes the drawer when it opens and the other way round, and
 * paints it above the page. It is a `<nav>` holding a list of links, not an
 * ARIA menu: its entries navigate.
 *
 * What the browser leaves to do: the menu's place under the button, and
 * closing it when an entry is chosen, when the page changes, when focus moves
 * on (Tab past the last entry, or the search dialog opening over the page),
 * and when the window grows to where the panel shows.
 */
function ButtonAndMenu({ children }: { children: React.ReactNode }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  // Follows the popover, which owns the state: for `aria-expanded`, and so
  // that the list is in the page only while it shows. Set as the menu is about
  // to open, and cleared once it has closed: on Escape the browser returns
  // focus to the button only if focus is still in the menu as it hides, which
  // it is not if the focused entry has been taken out of the page by then.
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // A layout effect, so the menu is in place before it is painted.
  useLayoutEffect(() => {
    const button = buttonRef.current;
    const menu = menuRef.current;
    if (!open || !button || !menu) return;
    const place = () => {
      const box = button.getBoundingClientRect();
      const rtl = getComputedStyle(button).direction === 'rtl';
      const start = rtl ? document.documentElement.clientWidth - box.right : box.left;
      menu.style.setProperty('--qe-outline-menu-start', `${start}px`);
    };
    const onResize = () => {
      if (button.getClientRects().length > 0) place();
      else menu.hidePopover();
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Node;
      if (!menu.contains(target) && !button.contains(target)) menu.hidePopover();
    };
    place();
    window.addEventListener('resize', onResize);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [open]);

  // Between two pages of the same route this stays mounted. No-op when closed.
  useEffect(() => menuRef.current?.hidePopover(), [pathname]);

  // A click on an entry, or Enter on it: its link goes to the section, and
  // this closes the menu.
  const onChoose = (event: React.MouseEvent<HTMLElement>) => {
    const link = (event.target as Element).closest('a');
    // A click that opens the section somewhere else leaves this page as it is.
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Focus goes to the section, so that Tab carries on from there, and goes
    // first: hiding a popover that holds focus hands it back to the button.
    const heading = document.getElementById(link.dataset.heading ?? '');
    if (heading) {
      heading.tabIndex = -1;
      heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true });
      heading.focus({ preventScroll: true });
    }
    event.currentTarget.hidePopover();
  };

  const onBeforeToggle = (event: React.ToggleEvent<HTMLElement>) => {
    if (event.newState === 'open') setOpen(true);
  };

  const onToggle = (event: React.ToggleEvent<HTMLElement>) => {
    if (event.newState === 'open') revealCurrent(event.currentTarget);
    else setOpen(false);
  };

  // Safari does not focus a button that is clicked, and Escape returns focus
  // to whatever held it when the menu opened. No tooltip for that focus.
  const ignoreFocusRef = useRef(false);
  const focusOnClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (document.activeElement === event.currentTarget) return;
    ignoreFocusRef.current = true;
    event.currentTarget.focus();
  };

  return (
    <>
      <Tooltip label={LABEL} asChild showIf={needsTooltip} ignoreNextFocusRef={ignoreFocusRef}>
        <button
          ref={buttonRef}
          type="button"
          popovertarget={MENU_ID}
          aria-label={LABEL}
          aria-expanded={open}
          aria-controls={MENU_ID}
          className="qe-outline-button"
          onClick={focusOnClick}
        >
          <List className="qe-outline-button__icon" width={20} height={20} aria-hidden="true" />
          <span className="qe-outline-button__label">{LABEL}</span>
          <ChevronDown
            className="qe-outline-button__chevron"
            width={16}
            height={16}
            aria-hidden="true"
          />
        </button>
      </Tooltip>
      <nav
        ref={menuRef}
        id={MENU_ID}
        // A click between the entries focuses the menu, not the page behind
        // it, so Escape still finds focus in the menu to return to the button.
        tabIndex={-1}
        popover="auto"
        aria-label={LABEL}
        className="qe-outline-menu"
        onBeforeToggle={onBeforeToggle}
        onToggle={onToggle}
        onClick={onChoose}
      >
        {open && children}
      </nav>
    </>
  );
}

/**
 * Only while the label is hidden, and not over the open menu, nor as the
 * closing menu returns focus to the button, which is still expanded then.
 */
function needsTooltip(button: HTMLElement): boolean {
  const label = button.querySelector('.qe-outline-button__label');
  return button.getAttribute('aria-expanded') !== 'true' && label?.getClientRects().length === 0;
}

/**
 * Scrolls a long list until the entry the reader is in is halfway down the
 * menu. It opens at its top, so that entry can only be below the fold. Sets
 * the menu's own scroll, where `scrollIntoView` could move the page behind it.
 */
function revealCurrent(menu: HTMLElement) {
  const current = menu.querySelector('[aria-current]');
  if (!current) return;
  const below = current.getBoundingClientRect().bottom - menu.getBoundingClientRect().bottom;
  if (below > 0) menu.scrollTop += below + menu.clientHeight / 2;
}
