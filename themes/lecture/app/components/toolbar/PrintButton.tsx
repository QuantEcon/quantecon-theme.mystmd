import { FileDown } from 'lucide-react';
import { useEffect } from 'react';
import { Tooltip } from '@quantecon/theme-common/components/Tooltip';

/**
 * "Download PDF": prints the current page, and the browser's print dialog
 * saves it as a PDF. The Sphinx lecture sites offer a page PDF the same way,
 * under the same label. It needs nothing from the project, unlike Downloads,
 * so it is on every page. What prints is set by the `@media print` rules in
 * styles/app.css. Without JavaScript the button would do nothing, so its slot
 * (`.qe-print-slot`) is hidden there too.
 */
export function PrintButton({ size, showLabel }: { size: number; showLabel?: boolean }) {
  return (
    <Tooltip label="Download PDF" asChild>
      <button
        type="button"
        onClick={() => window.print()}
        aria-label="Download PDF"
        className="flex items-center cursor-pointer"
      >
        <FileDown className="opacity-90 hover:scale-110" width={size} height={size} />
        {showLabel && <span className="ms-2">Download PDF</span>}
      </button>
    </Tooltip>
  );
}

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
      restore = root.classList.contains('dark');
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
