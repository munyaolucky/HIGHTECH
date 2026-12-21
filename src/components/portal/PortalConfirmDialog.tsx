import { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface PortalConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function PortalConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: PortalConfirmDialogProps) {
  const titleId = useId();
  const messageId = useId();
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancelButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onCancel();
        }
      }}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="w-full md:max-w-md bg-[var(--ht-surface)] text-[var(--ht-text)] border-t md:border border-[var(--ht-border)] rounded-t-2xl md:rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl ht-pb-safe"
      >
        <div
          aria-hidden="true"
          className="md:hidden w-10 h-1 rounded-sm bg-[var(--ht-border-strong)] mx-auto -mt-1 mb-1"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                destructive
                  ? 'bg-[var(--ht-danger-soft)] text-[var(--ht-danger)]'
                  : 'bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)]'
              }`}
            >
              <AlertTriangle size={18} />
            </span>
            <h2
              id={titleId}
              className="font-display text-base font-bold text-[var(--ht-text)] leading-snug"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close confirmation"
            disabled={busy}
            onClick={onCancel}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <p id={messageId} className="text-sm text-[var(--ht-text-muted)] leading-relaxed">
          {message}
        </p>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] hover:bg-[var(--ht-surface-muted)] text-[var(--ht-text)] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[42px] px-4 py-2 rounded-lg text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer ${
              destructive
                ? 'bg-[#b82933] hover:bg-[#961f28]'
                : 'bg-[var(--ht-accent)] hover:bg-[var(--ht-accent-hover)]'
            }`}
          >
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}

export default PortalConfirmDialog;
