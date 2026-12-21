import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { FileText, Upload, X } from 'lucide-react';

export type FormFileUploadProps = {
  label: string;
  accept?: string;
  maxSizeMB?: number;
  multiple?: boolean;
  required?: boolean;
  disabled?: boolean;
  hint?: string;
  error?: string;
  onFilesSelected: (files: File[]) => void;
  className?: string;
};

export function matchesAcceptedFileType(file: Pick<File, 'name' | 'type'>, accept: string): boolean {
  const rules = accept
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  if (rules.length === 0 || rules.includes('*') || rules.includes('*/*')) {
    return true;
  }

  const fileName = file.name.toLowerCase();
  const mimeType = (file.type || '').toLowerCase();

  return rules.some((rule) => {
    if (rule.startsWith('.')) {
      return fileName.endsWith(rule);
    }
    if (rule.endsWith('/*')) {
      const prefix = rule.slice(0, -1);
      return mimeType.startsWith(prefix);
    }
    return mimeType === rule;
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Validates selected file count, type, and size in the browser before upload.
 * The server endpoint must independently validate file contents, permissions,
 * MIME type, and size before accepting or storing any upload.
 */
export function FormFileUpload({
  label,
  accept = '.pdf,.jpg,.jpeg,.png',
  maxSizeMB = 5,
  multiple = false,
  required = false,
  disabled = false,
  hint,
  error: externalError,
  onFilesSelected,
  className = '',
}: FormFileUploadProps) {
  const triggerId = useId();
  const errorId = `${triggerId}-error`;
  const hintId = `${triggerId}-hint`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [localError, setLocalError] = useState('');
  const [dragging, setDragging] = useState(false);

  const activeError = externalError || localError;

  function processFiles(selected: File[]) {
    const maxBytes = maxSizeMB * 1024 * 1024;
    setLocalError('');

    if (selected.length === 0) return;

    if (!multiple && selected.length > 1) {
      setLocalError('Please select only one file.');
      return;
    }

    const unsupported = selected.find((file) => !matchesAcceptedFileType(file, accept));
    if (unsupported) {
      setLocalError(`${unsupported.name} is not an accepted file type (${accept}).`);
      return;
    }

    const oversized = selected.find((file) => file.size > maxBytes);
    if (oversized) {
      setLocalError(`${oversized.name} exceeds the ${maxSizeMB} MB limit.`);
      return;
    }

    setFiles(selected);
    onFilesSelected(selected);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    processFiles(Array.from(event.target.files ?? []));
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    processFiles(Array.from(event.dataTransfer.files ?? []));
  }

  function removeFile(index: number) {
    const updated = files.filter((_, current) => current !== index);
    setFiles(updated);
    onFilesSelected(updated);
    setLocalError('');

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }

  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`.trim()}>
      <label
        htmlFor={triggerId}
        className="text-[13px] font-semibold text-[var(--ht-text)] leading-snug"
      >
        {label}
        {required && (
          <span className="ml-1 text-[var(--ht-danger)]" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <button
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-invalid={Boolean(activeError)}
        aria-describedby={
          [hint ? hintId : '', activeError ? errorId : ''].filter(Boolean).join(' ') || undefined
        }
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex w-full min-h-[140px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-5 py-5 text-center transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
          activeError
            ? 'border-[var(--ht-danger)] bg-[var(--ht-danger-soft)]/30'
            : dragging
              ? 'border-[var(--ht-accent)] bg-[var(--ht-accent-soft)]/60'
              : 'border-[var(--ht-border-strong)] bg-[var(--ht-surface-muted)] hover:border-[var(--ht-accent)] hover:bg-[var(--ht-accent-soft)]/35'
        }`}
      >
        <span
          aria-hidden="true"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)]"
        >
          <Upload size={18} />
        </span>
        <span className="text-sm font-semibold text-[var(--ht-text)]">
          {multiple ? 'Choose or drop files' : 'Choose or drop a file'}
        </span>
        <span className="text-xs text-[var(--ht-text-muted)]">
          Accepted: {accept} · Maximum {maxSizeMB} MB
        </span>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      {hint && (
        <small id={hintId} className="text-xs leading-relaxed text-[var(--ht-text-muted)]">
          {hint}
        </small>
      )}

      {activeError && (
        <small id={errorId} className="text-xs font-medium text-[var(--ht-danger)]" role="alert">
          {activeError}
        </small>
      )}

      {files.length > 0 && (
        <ul className="mt-1 grid gap-2 list-none p-0 m-0">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2.5"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <FileText
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-[var(--ht-accent-text)]"
                />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-[var(--ht-text)]">
                    {file.name}
                  </span>
                  <span className="block font-mono text-[11px] tabular-nums text-[var(--ht-text-subtle)]">
                    {formatFileSize(file.size)}
                  </span>
                </span>
              </span>

              <button
                type="button"
                onClick={() => removeFile(index)}
                aria-label={`Remove ${file.name}`}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-md border border-[var(--ht-danger)]/35 px-2.5 py-1 text-xs font-medium text-[var(--ht-danger)] hover:bg-[var(--ht-danger-soft)] transition-colors cursor-pointer"
              >
                <X size={13} aria-hidden="true" />
                <span>Remove</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
