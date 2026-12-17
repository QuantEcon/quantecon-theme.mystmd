import React, { useEffect, useMemo, useState } from 'react';
import { useProjectManifest, useSiteManifest } from '@myst-theme/providers';
import { htmlLang } from '@quantecon/theme-common/i18n';
import { bookPdfs } from '~/citation';
import { canonicalLang, formatFileSize, pdfItems, sameOrigin, sizeFromHead, type PdfItem } from '~/pdfMenu';
import { Icon, PDF_ICON } from './BookShell';
import { Disclosure } from './Disclosure';

/** The book's own language: the page's `lang`, as app/root.tsx sets it, in canonical form. */
function useBookLang(): string {
  const config = useSiteManifest();
  return canonicalLang(htmlLang((config as any)?.options));
}

/**
 * The book's PDFs, one menu row each (app/pdfMenu.ts): the PDFs among the
 * project's `downloads`, each with its language. With two or more, the
 * cover's Download PDF button and the masthead's icon open a menu of them,
 * and the drawer lists each; with one, they download it, as before.
 */
export function usePdfItems(): PdfItem[] {
  const project = useProjectManifest();
  const lang = useBookLang();
  return useMemo(() => pdfItems(bookPdfs(project as any), lang), [project, lang]);
}

/**
 * Each file's size, once asked for: a `HEAD` request per URL, made once per
 * page load and shared by every menu, so the cover's menu and the masthead's
 * ask once between them. A file whose size cannot be read (no
 * `Content-Length`, a network error) has none, and so does a file on another
 * origin, which is not asked for: without CORS the browser would report the
 * refused request as an error.
 */
const sizeRequests = new Map<string, Promise<number | undefined>>();
function fileSize(url: string): Promise<number | undefined> {
  let request = sizeRequests.get(url);
  if (!request) {
    request = sameOrigin(url, window.location.href)
      ? fetch(url, { method: 'HEAD' }).then(sizeFromHead, () => undefined)
      : Promise.resolve(undefined);
    sizeRequests.set(url, request);
  }
  return request;
}

/** The sizes of the files at `urls`, read once `active` is first true; nothing is fetched before. */
function useFileSizes(urls: string[], active: boolean): Record<string, number | undefined> {
  const [sizes, setSizes] = useState<Record<string, number | undefined>>({});
  const key = urls.join('\n');
  useEffect(() => {
    if (!active) return;
    let live = true;
    for (const url of urls) {
      fileSize(url).then((size) => {
        if (live && size) setSizes((s) => ({ ...s, [url]: size }));
      });
    }
    return () => {
      live = false;
    };
    // `key` stands for `urls`, which is a new array on every render.
  }, [active, key]);
  return sizes;
}

/**
 * The PDF menu: the cover's Download PDF button (`look="button"`) or the
 * masthead's download icon (`look="icon"`), with a chevron, opening a list of
 * the book's PDFs. Each row shows the PDF's language tag (EN, 中文), its
 * title, in its language (`lang` on the row), and "PDF" with the file's
 * size, read the first time the menu opens; it downloads the file under its
 * own name, as the single link does. Following one closes the menu, the
 * focus back on its button. Below 600px the masthead's menu gives way to the
 * drawer's list (PdfDrawerLinks).
 */
export function PdfMenu({ look, items }: { look: 'button' | 'icon'; items: PdfItem[] }) {
  const bookLang = useBookLang();
  const [opened, setOpened] = useState(false);
  const urls = items.map((item) => item.pdf.url).filter((url): url is string => !!url);
  const sizes = useFileSizes(urls, opened);
  return (
    <Disclosure
      look={look}
      label="Download PDF"
      icon={PDF_ICON}
      chevron
      closeOnLink
      className={look === 'icon' ? 'qb-masthead__link' : undefined}
      onOpenChange={(open) => open && setOpened(true)}
    >
      <ul className="qb-pdf-menu">
        {items.map((item, i) => {
          const size = formatFileSize(item.pdf.url ? sizes[item.pdf.url] : undefined);
          return (
            <li key={item.pdf.url ?? i}>
              <a className="qb-pdf-menu__item" href={item.pdf.url} download={item.pdf.filename} lang={item.lang}>
                <span className="qb-chip" suppressHydrationWarning>
                  {item.chip}
                </span>
                <span className="qb-pdf-menu__text">
                  <span className="qb-pdf-menu__title">{item.label}</span>
                  <span className="qb-pdf-menu__meta" lang={item.lang === bookLang ? undefined : bookLang}>
                    {size ? `PDF · ${size}` : 'PDF'}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </Disclosure>
  );
}

/**
 * The drawer's PDFs, below 600px, for a book with two or more: each on its
 * own line, a drawer link with the download arrow, the PDF's title and its
 * language tag, so none hides behind a second tap. Its name begins with the
 * hidden words "Download PDF:", so a title that does not say PDF still says
 * what the link does.
 */
export function PdfDrawerLinks({ items }: { items: PdfItem[] }) {
  const bookLang = useBookLang();
  return (
    <>
      {items.map((item, i) => (
        <a
          key={item.pdf.url ?? i}
          className="qb-drawer__link qb-drawer__pdf"
          href={item.pdf.url}
          download={item.pdf.filename}
          lang={item.lang}
        >
          <Icon className="qb-num" d={PDF_ICON} />
          <span className="sr-only" lang={item.lang === bookLang ? undefined : bookLang}>
            Download PDF:{' '}
          </span>
          <span className="qb-drawer__pdf-title">{item.label}</span>
          <span className="qb-chip" suppressHydrationWarning>
            {item.chip}
          </span>
        </a>
      ))}
    </>
  );
}
