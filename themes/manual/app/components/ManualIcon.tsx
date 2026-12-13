import { ICON_PATHS, ICON_STROKE, ICON_VIEWBOX } from '~/icon';

/**
 * The manual icon (app/icon.ts), stroked in `currentColor`: the header's
 * mark, in the accent (styles/shell.css). It is hidden from assistive
 * technology, as the link around it names the manual in its text.
 */
export function ManualIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox={ICON_VIEWBOX}
      fill="none"
      stroke="currentColor"
      strokeWidth={ICON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
