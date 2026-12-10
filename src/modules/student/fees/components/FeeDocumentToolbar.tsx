import React from 'react';
import { Download, FileSpreadsheet, Printer, RefreshCw } from 'lucide-react';

export interface FeeDocumentToolbarProps {
  onSync?: () => void;
  syncing?: boolean;
  syncLabel?: string;
  onPrint?: () => void;
  printLabel?: string;
  onDownloadPdf?: () => void;
  pdfLabel?: string;
  pdfDisabled?: boolean;
  onExportSecondary?: () => void;
  secondaryLabel?: string;
  secondaryDisabled?: boolean;
  compact?: boolean;
}

export default function FeeDocumentToolbar({
  onSync,
  syncing = false,
  syncLabel = 'Sync Ledger',
  onPrint,
  printLabel = 'Print',
  onDownloadPdf,
  pdfLabel = 'Download PDF',
  pdfDisabled = false,
  onExportSecondary,
  secondaryLabel = 'Export CSV',
  secondaryDisabled = false,
  compact = false,
}: FeeDocumentToolbarProps) {
  const handlePrint = () => {
    if (onPrint) {
      onPrint();
      return;
    }
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const baseHeight = compact ? 'min-h-[34px] px-3 py-1.5' : 'min-h-[38px] px-3.5 py-2';

  return (
    <div
      role="toolbar"
      aria-label="Document print and PDF export actions"
      className="flex flex-wrap items-center gap-2 print:hidden"
    >
      {onSync && (
        <button
          type="button"
          onClick={onSync}
          disabled={syncing}
          className={`${baseHeight} border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5`}
        >
          <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{syncing ? 'Syncing…' : syncLabel}</span>
        </button>
      )}

      <button
        type="button"
        onClick={handlePrint}
        className={`${baseHeight} border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5`}
      >
        <Printer size={14} aria-hidden="true" />
        <span>{printLabel}</span>
      </button>

      {onDownloadPdf && (
        <button
          type="button"
          onClick={onDownloadPdf}
          disabled={pdfDisabled}
          className={`${baseHeight} bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5`}
        >
          <Download size={14} aria-hidden="true" />
          <span>{pdfLabel}</span>
        </button>
      )}

      {onExportSecondary && (
        <button
          type="button"
          onClick={onExportSecondary}
          disabled={secondaryDisabled}
          className={`${baseHeight} border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5`}
        >
          <FileSpreadsheet size={14} aria-hidden="true" />
          <span>{secondaryLabel}</span>
        </button>
      )}
    </div>
  );
}
