/**
 * The arrow that marks a link out of the site, after its text: a toc `url:`
 * entry in the contents rail, the page's edit link, and the title of a card
 * that opens in a new tab. It is hidden from assistive technology: a link
 * that opens a new tab says so in its text.
 */
export function ExternalArrow() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d="M6 3.5H3.5v9h9V10M9 3.5h3.5V7M12.5 3.5 7 9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
