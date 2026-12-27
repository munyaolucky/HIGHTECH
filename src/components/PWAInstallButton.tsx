import React, { useMemo, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, installApp } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  const isIosSafari = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/i.test(ua) && /Safari/i.test(ua) && !/CriOS|FxiOS/i.test(ua);
  }, []);

  if (isInstalled) return null;
  if (!isInstallable && !isIosSafari) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await installApp();
    } else if (isIosSafari) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Install HIGHTECH INTERNATIONAL COLLEGE app"
        className={
          className ||
          `inline-flex items-center gap-1.5 rounded bg-white/10 hover:bg-white/20 text-white px-2.5 py-1 text-xs font-semibold transition ${
            compact ? '' : 'whitespace-nowrap'
          }`
        }
      >
        <Download className="h-3.5 w-3.5 text-amber-300" />
        <span>Install App</span>
      </button>

      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install app on iOS"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-3 text-slate-800 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                Install HIGHTECH INTERNATIONAL COLLEGE App
              </h3>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Tap the <Share className="inline h-3.5 w-3.5 text-[#153b70] dark:text-blue-400" /> Share button in Safari, then choose <strong>Add to Home Screen</strong> for quick access.
            </p>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full rounded-xl bg-[#153b70] hover:bg-[#0f274a] py-2.5 text-xs font-bold text-white transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
