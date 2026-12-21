import { Loader2 } from 'lucide-react';

export type FormActionsProps = {
  onCancel?: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  loadingLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  className?: string;
};

export function FormActions({
  onCancel,
  submitLabel = 'Save changes',
  cancelLabel = 'Cancel',
  loadingLabel = 'Saving...',
  loading = false,
  disabled = false,
  destructive = false,
  className = '',
}: FormActionsProps) {
  return (
    <div
      className={`flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-4 border-t border-[var(--ht-border)] ${className}`.trim()}
    >
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="inline-flex min-h-[46px] sm:min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] hover:bg-[var(--ht-surface-muted)] px-5 py-2.5 text-sm font-semibold text-[var(--ht-text)] transition-colors disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap cursor-pointer"
        >
          {cancelLabel}
        </button>
      )}

      <button
        type="submit"
        disabled={disabled || loading}
        className={`inline-flex min-h-[46px] sm:min-h-[42px] items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap cursor-pointer ${
          destructive
            ? 'bg-[#b82933] hover:bg-[#961f28]'
            : 'bg-[var(--ht-accent)] hover:bg-[var(--ht-accent-hover)]'
        }`}
      >
        {loading && <Loader2 size={16} className="animate-spin shrink-0" aria-hidden="true" />}
        <span>{loading ? loadingLabel : submitLabel}</span>
      </button>
    </div>
  );
}
