import React, { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react';

export interface AcademicExportActionItem {
  id: string;
  label: string;
  format: 'pdf' | 'csv';
  variant?: 'primary' | 'secondary';
  title?: string;
  disabled?: boolean;
  onExport: () => Promise<string | void>;
}

export interface AcademicExportActionsProps {
  items: AcademicExportActionItem[];
  compact?: boolean;
  ariaLabel?: string;
  className?: string;
  onSuccess?: (message: string, itemId: string) => void;
  onError?: (message: string, itemId: string) => void;
}

export function AcademicExportActions({
  items,
  compact = false,
  ariaLabel = 'Academic record export actions',
  className = '',
  onSuccess,
  onError,
}: AcademicExportActionsProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleClick = async (item: AcademicExportActionItem) => {
    if (item.disabled || activeId !== null) return;
    setActiveId(item.id);
    try {
      const filename = await item.onExport();
      const message = filename ? `Downloaded ${filename}.` : `${item.label} downloaded.`;
      onSuccess?.(message, item.id);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : `Unable to export ${item.format.toUpperCase()} document.`;
      onError?.(message, item.id);
    } finally {
      if (mountedRef.current) {
        setActiveId(null);
      }
    }
  };

  const sizeClass = compact ? 'px-2.5 py-1.5 text-[11px] gap-1' : 'px-3.5 py-2 text-xs gap-1.5';
  const iconSize = compact ? 12 : 14;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-2 ${className}`.trim()}
    >
      {items.map((item) => {
        const isBusy = activeId === item.id;
        const isPrimary = item.variant === 'primary';
        const toneClass = isPrimary
          ? 'bg-[#102D50] hover:bg-[#0b203a] dark:bg-[#1769AA] dark:hover:bg-[#12568E] text-white border border-transparent'
          : 'border border-[var(--ht-border)] bg-[var(--ht-surface)] hover:bg-[var(--ht-surface-muted)] text-[var(--ht-text)]';
        const Icon = item.format === 'csv' ? FileSpreadsheet : FileText;

        return (
          <button
            key={item.id}
            type="button"
            disabled={Boolean(item.disabled || activeId !== null)}
            aria-busy={isBusy || undefined}
            title={item.title}
            onClick={() => void handleClick(item)}
            className={`inline-flex items-center justify-center rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${sizeClass} ${toneClass}`}
          >
            {isBusy ? (
              <Loader2 size={iconSize} className="animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Icon size={iconSize} className="shrink-0" aria-hidden="true" />
            )}
            <span>{isBusy ? 'Exporting...' : item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default AcademicExportActions;
