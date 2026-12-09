import { FileDown } from 'lucide-react';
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
