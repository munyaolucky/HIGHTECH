import React, { useState } from 'react';
import { Download, FileDown, Printer } from 'lucide-react';
import {
  downloadFormattedReportPdf,
  type FormattedPdfReportOptions,
} from '../utils/formattedPdfReport';

interface ReportExportActionsProps {
  /** Return PDF report options lazily when the user clicks Download PDF */
  getPdfOptions: () => FormattedPdfReportOptions;
  fileName?: string;
  pdfLabel?: string;
  printLabel?: string;
  csvLabel?: string;
  onExportCsv?: () => void;
  disabled?: boolean;
  onSuccess?: (message: string) => void;
  onError?: (message: string) => void;
  className?: string;
}

export function ReportExportActions({
  getPdfOptions,
  fileName,
  pdfLabel = 'Export PDF',
  printLabel = 'Print',
  csvLabel = 'Export CSV',
  onExportCsv,
  disabled = false,
  onSuccess,
  onError,
  className = '',
}: ReportExportActionsProps) {
  const [exporting, setExporting] = useState(false);

  const handleDownloadPdf = () => {
    if (disabled || exporting) return;
    setExporting(true);
    try {
      const options = getPdfOptions();
      const savedName = downloadFormattedReportPdf(options, fileName);
      onSuccess?.(`Downloaded formatted PDF: ${savedName}`);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to generate PDF document.');
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 print:hidden ${className}`}
      role="group"
      aria-label="Print and export document actions"
    >
      <button
        type="button"
        onClick={handleDownloadPdf}
        disabled={disabled || exporting}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#d92332] hover:bg-[#b81d2a] disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92332]/50"
      >
        <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{exporting ? 'Preparing PDF...' : pdfLabel}</span>
      </button>

      <button
        type="button"
        onClick={handlePrint}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{printLabel}</span>
      </button>

      {onExportCsv && (
        <button
          type="button"
          onClick={onExportCsv}
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{csvLabel}</span>
        </button>
      )}
    </div>
  );
}

export default ReportExportActions;
