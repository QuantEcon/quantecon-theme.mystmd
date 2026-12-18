/**
 * The book's line-icon component, and the icon paths several components
 * share. They live in their own module, which imports nothing of the book's,
 * so that BookShell and the menus it draws (PdfMenu, CiteMenu, CodeMenu and
 * their Disclosure) can each import them without importing one another in a
 * cycle. A path only one component draws stays in that component.
 */

/** A 16px line icon, drawn from one path in a 24px box, in the text colour. */
export function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

/** A download arrow, for the book's PDF. */
export const PDF_ICON = 'M12 3v12M7 11l5 5 5-5M5 21h14';
/** The GitHub mark, for the book's source. */
export const SOURCE_ICON =
  'M9 19c-5 1.5-5-2.5-7-3m14 6v-3.9a3.4 3.4 0 0 0-.9-2.6c3-.3 6.2-1.5 6.2-6.7A5.2 5.2 0 0 0 20 4.8 4.9 4.9 0 0 0 19.9 1S18.7.6 16 2.5a13.4 13.4 0 0 0-7 0C6.3.6 5.1 1 5.1 1A4.9 4.9 0 0 0 5 4.8 5.2 5.2 0 0 0 3.7 8.4c0 5.2 3.2 6.4 6.2 6.7a3.4 3.4 0 0 0-.9 2.6V22';
