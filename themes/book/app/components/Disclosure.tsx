/**
 * Disclosure: a button that shows and hides a panel under it, for the cover's
 * and the masthead's menus (the PDF menu here; Cite and Code build on it).
 * The panel holds whatever it is given: a list of links, or tabs, a text
 * block and buttons.
 *
 * It is the WAI-ARIA disclosure pattern, not an ARIA menu (`role="menu"`):
 * the panel holds links and controls, which assistive technology should meet
 * as links and controls. The trigger is a `<button>` with `aria-expanded` and
 * `aria-controls`; the panel is a `<div>` with the `hidden` attribute while
 * closed. The server renders it closed, so the markup matches at hydration.
 *
 * Behaviour:
 * - Enter, Space or a click on the trigger opens and closes the panel.
 * - Escape closes it, unless something else has already handled that
 *   Escape (`defaultPrevented`, as a dialog does), and puts the focus back
 *   on the trigger if the focus was in the disclosure or nowhere.
 * - A press outside it, or the focus moving to anything outside it, closes it.
 *   "Outside" is outside the wrapper's DOM: content a child renders into a
 *   portal counts as outside, and a press on it closes the panel. No menu
 *   needs a portal today; one that does would add a way to name it inside.
 * - Opening one panel closes any other that is open.
 * - The panel opens under the trigger, aligned with its start (`align
 *   "start"`, the cover) or its end (`"end"`, the masthead): logical sides,
 *   so a right-to-left edition mirrors. When that would cross the viewport's
 *   edge, it is shifted back inside, 12px clear of the edge, and fitted again
 *   when the window or the panel's content changes size. A panel the
 *   stylesheet puts in the flow (`position: static`, as the drawer's Cite
 *   panel is) stays where its container puts it.
 *
 * Props:
 *   look        'button' | 'icon'. 'button': a cover button (`qb-btn
 *               qb-btn--ghost`): its icon, then `label` as its text. 'icon': a
 *               masthead icon (`qb-icon`): its icon only, `label` its
 *               accessible name (hidden text) and its tooltip (`title`).
 *   label       string. The trigger's text (button) or name (icon).
 *   icon        string | ReactNode. The path of a 16px line icon (an `Icon`
 *               `d`, such as PDF_ICON), or an element to draw instead.
 *   chevron     boolean, default false. A small down chevron after the label
 *               or icon, turning up while the panel is open: for a panel that
 *               lists choices.
 *   align       'start' | 'end'. The panel's side; default 'start' for a
 *               button, 'end' for an icon.
 *   className   string. More classes on the wrapper, such as
 *               `qb-masthead__link`, which hides a masthead control below
 *               600px.
 *   triggerClassName  string. The trigger's classes in place of its look's
 *               (`qb-btn qb-btn--ghost`, `qb-icon`), such as
 *               `qb-drawer__link` for a drawer's row (the Cite menu's, in
 *               CiteMenu.tsx); `qb-disclosure__trigger` stays.
 *   panelClassName  string. More classes on the panel, such as one that sets
 *               its width.
 *   panelLabel  string. The panel's accessible name, when it needs one other
 *               than the trigger's; the panel is then a named `group`.
 *   closeOnLink boolean, default false. Close the panel, focus back on the
 *               trigger, when a link in it is followed (a download, a link
 *               to another site).
 *   onOpenChange (open: boolean) => void. Called on each open and close: the
 *               PDF menu reads its files' sizes the first time it opens.
 *   children    ReactNode. The panel's content. A component inside can call
 *               `useDisclosure()` for `{ open, close }`; `close()` puts the
 *               focus back on the trigger, `close(false)` does not.
 *
 * Example (the masthead's PDF menu, app/components/PdfMenu.tsx):
 *
 *   <Disclosure look="icon" label="Download PDF" icon={PDF_ICON} chevron
 *     className="qb-masthead__link" closeOnLink onOpenChange={...}>
 *     <ul className="qb-pdf-menu">...</ul>
 *   </Disclosure>
 *
 * Styles: styles/book.css, "Disclosure menus" (`qb-disclosure*`).
 */
import React, { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './BookShell';

export type DisclosureProps = {
  look: 'button' | 'icon';
  label: string;
  icon: string | React.ReactNode;
  chevron?: boolean;
  align?: 'start' | 'end';
  className?: string;
  triggerClassName?: string;
  panelClassName?: string;
  panelLabel?: string;
  closeOnLink?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
};

type DisclosureApi = { open: boolean; close: (focusTrigger?: boolean) => void };

const DisclosureContext = createContext<DisclosureApi>({ open: false, close: () => {} });

/** The enclosing disclosure's state, for content in its panel. */
export function useDisclosure(): DisclosureApi {
  return useContext(DisclosureContext);
}

/** The disclosure that is open, if any: opening another closes it. */
let current: { id: string; close: () => void } | undefined;

/** How far the panel keeps from the viewport's edge, in px. */
const EDGE = 12;

// Layout effects do not run on the server; this keeps React from saying so.
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** The down chevron after a trigger's label: it turns up while open (book.css). */
function Chevron() {
  return (
    <svg
      className="qb-disclosure__chevron"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden="true"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function Disclosure({
  look,
  label,
  icon,
  chevron = false,
  align,
  className,
  triggerClassName,
  panelClassName,
  panelLabel,
  closeOnLink = false,
  onOpenChange,
  children,
}: DisclosureProps) {
  const id = useId();
  const panelId = `qb-disclosure-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  const close = useCallback((focusTrigger = true) => {
    setOpen(false);
    if (focusTrigger) trigger.current?.focus();
  }, []);

  // Close any other disclosure that is open, and tell the owner of a change.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      if (current && current.id !== panelId) current.close();
      current = { id: panelId, close: () => setOpen(false) };
    } else if (current?.id === panelId) {
      current = undefined;
    }
    if (open !== wasOpen.current) onOpenChangeRef.current?.(open);
    wasOpen.current = open;
  }, [open, panelId]);
  useEffect(
    () => () => {
      if (current?.id === panelId) current = undefined;
    },
    [panelId],
  );

  // While open: Escape closes, and so does a press anywhere outside. The
  // press is caught on its way down (capture), so a control that stops its
  // click from bubbling, such as a breadcrumb, still closes the panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      // Back to the trigger only from inside the disclosure or from nowhere:
      // never away from whatever else has the focus.
      const focused = document.activeElement;
      close(!focused || focused === document.body || !!wrapper.current?.contains(focused));
    };
    const onPress = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPress, true);
    };
  }, [open, close]);

  // Keep the open panel inside the viewport: measure it where the stylesheet
  // puts it, and shift it back by any overlap with either edge. Again when
  // the window changes size, and when the panel does (a file size arriving,
  // another tab, a font swapped in); the shift itself changes no size.
  useClientLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    const fit = () => {
      el.style.translate = '';
      // A panel the stylesheet puts in the flow (the drawer's Cite panel,
      // under its row) sits inside its container, which may still be moving
      // (the drawer sliding in): it is not fitted.
      if (getComputedStyle(el).position === 'static') return;
      const box = el.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      let dx = 0;
      if (box.right > width - EDGE) dx = width - EDGE - box.right;
      if (box.left + dx < EDGE) dx = EDGE - box.left;
      if (dx) el.style.translate = `${Math.round(dx)}px 0`;
    };
    fit();
    window.addEventListener('resize', fit);
    const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(fit);
    resized?.observe(el);
    return () => {
      window.removeEventListener('resize', fit);
      resized?.disconnect();
      el.style.translate = '';
    };
  }, [open]);

  const side = align ?? (look === 'icon' ? 'end' : 'start');
  const iconNode = typeof icon === 'string' ? <Icon d={icon} /> : icon;
  const triggerClass = triggerClassName
    ? `${triggerClassName} qb-disclosure__trigger`
    : look === 'icon'
      ? `qb-icon qb-disclosure__trigger${chevron ? ' qb-icon--chevron' : ''}`
      : 'qb-btn qb-btn--ghost qb-disclosure__trigger';

  return (
    <div
      ref={wrapper}
      className={`qb-disclosure qb-disclosure--${side}${className ? ` ${className}` : ''}`}
      data-open={open ? '' : undefined}
      // The focus moving out of the trigger and the panel closes it. A blur
      // to nowhere (the window losing focus, a press on plain text) does not:
      // the press is handled above, and returning to the window finds it open.
      onBlur={(e) => {
        const to = e.relatedTarget as Node | null;
        if (open && to && !wrapper.current?.contains(to)) close(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={triggerClass}
        aria-expanded={open}
        aria-controls={panelId}
        title={look === 'icon' ? label : undefined}
        onClick={() => setOpen(!open)}
      >
        {iconNode}
        {look === 'icon' ? <span className="sr-only">{label}</span> : label}
        {chevron && <Chevron />}
      </button>
      <div
        ref={panel}
        id={panelId}
        className={`qb-disclosure__panel${panelClassName ? ` ${panelClassName}` : ''}`}
        hidden={!open}
        role={panelLabel ? 'group' : undefined}
        aria-label={panelLabel}
        onClick={
          closeOnLink
            ? (e) => {
                // After the link's own default action (a download, a new tab).
                if ((e.target as Element).closest?.('a[href]')) setTimeout(() => close(true), 0);
              }
            : undefined
        }
      >
        <DisclosureContext.Provider value={{ open, close }}>{children}</DisclosureContext.Provider>
      </div>
    </div>
  );
}
