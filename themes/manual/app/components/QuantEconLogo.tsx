import { LOGO_VIEWBOX, MARK, MARK_VIEWBOX, WORDMARK, WORDMARK_TRANSFORM } from '~/logo';

/** The mark's sixteen bars, each colour's four in a group that fills them. */
function Bars() {
  return (
    <>
      {MARK.map(({ fill, bars }) => (
        <g key={fill} fill={fill}>
          {bars.map(([x, y, width, height]) => (
            <rect key={x} x={x} y={y} width={width} height={height} />
          ))}
        </g>
      ))}
    </>
  );
}

/**
 * QuantEcon's mark alone, cropped to its bars (app/logo.ts): the header's
 * brand. It is hidden from assistive technology, as the link around it
 * names QuantEcon in its text.
 */
export function QuantEconMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={MARK_VIEWBOX} aria-hidden="true" focusable="false">
      <Bars />
    </svg>
  );
}

/**
 * QuantEcon's logo, the mark and the wordmark (app/logo.ts): the footer's.
 * The wordmark is drawn in `currentColor`, so the stylesheet sets its colour
 * in each mode. Hidden from assistive technology: the link around it says
 * "QuantEcon" in text.
 */
export function QuantEconLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={LOGO_VIEWBOX} aria-hidden="true" focusable="false">
      <Bars />
      <g fill="currentColor" transform={WORDMARK_TRANSFORM}>
        {WORDMARK.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
