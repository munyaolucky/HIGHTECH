import { useEffect, useId, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'footer' | 'surface';
  compact?: boolean;
  label?: string;
  className?: string;
}

export function PWAInstallButton({
  variant = 'surface',
  compact = false,
  label = 'Install App',
  className = '',
}: PWAInstallButtonProps) {
  const { canInstall, hasNativePrompt, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [installing, setInstalling] = useState(false);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!showIOSGuide || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled || !canInstall) return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      setInstalling(true);
      try {
        await install();
      } finally {
        setInstalling(false);
      }
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const variantClasses =
    variant === 'sidebar'
      ? `w-full py-2 px-3 rounded-lg flex items-center gap-2.5 text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white border border-white/12 transition-colors whitespace-nowrap ${
          compact ? 'justify-center px-0' : ''
        }`
      : variant === 'footer'
        ? 'inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#102b52] hover:bg-[#193d70] border border-[#28518d] hover:border-[#ffc928] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        : 'inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg bg-[var(--ht-surface)] hover:bg-[var(--ht-surface-muted)] border border-[var(--ht-border-strong)] text-[var(--ht-text)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={installing}
        title={compact ? label : undefined}
        aria-label={label}
        className={`${variantClasses} ${className}`.trim()}
      >
        <Download size={15} className="shrink-0" aria-hidden="true" />
        {!compact && <span className="truncate">{installing ? 'Installing...' : label}</span>}
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowIOSGuide(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            className="w-full md:max-w-md bg-[var(--ht-surface)] text-[var(--ht-text)] border-t md:border border-[var(--ht-border)] rounded-t-2xl md:rounded-2xl p-6 space-y-4 shadow-2xl ht-pb-safe"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id={titleId} className="font-display text-base font-bold text-[var(--ht-text)]">
                  Install HIGHTECH COLLEGE
                </h2>
                <p id={descId} className="text-xs text-[var(--ht-text-muted)] mt-1">
                  Add the portal to your iPhone or iPad home screen for quick full-screen access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close installation instructions"
                className="p-2 rounded-lg text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] shrink-0"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <ol className="space-y-3 text-sm text-[var(--ht-text)] list-decimal list-inside">
              <li className="leading-relaxed">
                Tap the{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--ht-accent-text)]">
                  <Share size={14} aria-hidden="true" /> Share
                </span>{' '}
                button in the Safari toolbar.
              </li>
              <li className="leading-relaxed">
                Scroll down and choose <strong className="font-semibold">Add to Home Screen</strong>.
              </li>
              <li className="leading-relaxed">
                Tap <strong className="font-semibold">Add</strong> in the top-right corner.
              </li>
            </ol>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[var(--ht-accent)] hover:bg-[var(--ht-accent-hover)] text-white text-xs font-semibold transition-colors"
              >
                Done
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export default PWAInstallButton;
