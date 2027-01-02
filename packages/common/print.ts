import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

/**
 * Prints in the light scheme whatever scheme the reader has. Paper is white,
 * and a browser leaves out background colours when it prints, so the dark
 * scheme's white text and dark code palette would print on white; the Sphinx
 * lecture sites print black on white in either scheme. The page takes the
 * light scheme on `beforeprint` and its own back on `afterprint`, so a print
 * from Ctrl+P or the browser's menu gets it too.
 */
export function usePrintInLight() {
  useEffect(() => {
    const root = document.documentElement;
    let restore = false;
    const before = () => {
      // A second `beforeprint` finds the light scheme that the first one set
      restore ||= root.classList.contains('dark');
      if (restore) root.classList.replace('dark', 'light');
    };
    const after = () => {
      if (restore) root.classList.replace('light', 'dark');
      restore = false;
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
}

/**
 * Whether the page is being printed, for what has to be rendered for paper
 * and not only styled for it: a list that shows its first entries and a "Show
 * all" button prints only those entries. The browser takes the page as it is
 * when `beforeprint` returns, so the change is rendered before it does.
 */
export function usePrinting(): boolean {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
  return printing;
}
