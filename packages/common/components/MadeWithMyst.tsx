/**
 * "Made with MyST": the MyST project's credit, as plain text, linking to the
 * project's page for it (the address upstream's own "Made with MyST" badge
 * uses). Each theme's footer puts it after its "A theme by QuantEcon" credit
 * and styles it there, through `className`. It leaves the site, so it opens
 * in a new tab and says so in its name, "Made with MyST (opens in a new
 * tab)", the rest of which is hidden text. A theme with editions in other
 * languages passes `lang="en"` and `dir="ltr"`, as the words are English.
 */
export function MadeWithMyst({
  className,
  lang,
  dir,
}: {
  className?: string;
  lang?: string;
  dir?: 'ltr' | 'rtl';
}) {
  return (
    <a
      className={className}
      href="https://mystmd.org/made-with-myst"
      target="_blank"
      rel="noreferrer"
      lang={lang}
      dir={dir}
    >
      Made with MyST
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
