import React, { useEffect } from 'react';
import { Cake, Clock, Languages, Quote, Sparkles, X } from 'lucide-react';
import { useWelcomeExperience } from '../hooks/useWelcomeExperience';
import { FestiveLogo } from './FestiveLogo';

export function WelcomeWindow() {
  const {
    welcome,
    preferences,
    welcomeOpen,
    dismissWelcome,
    updatePreferences,
  } = useWelcomeExperience();

  useEffect(() => {
    if (!welcomeOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissWelcome();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [welcomeOpen, dismissWelcome]);

  if (!welcomeOpen || !welcome) {
    return null;
  }

  const lang = preferences?.preferredLanguage === 'sw' ? 'sw' : 'en';
  const greetingText = lang === 'sw' ? welcome.greetingSw : welcome.greeting;

  return (
    <div
      className="ce-welcome-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ce-welcome-heading"
    >
      <div className="ce-welcome-dialog">
        <div className="ce-welcome-header flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <FestiveLogo size="md" variant="sidebar" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-amber-200">
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} aria-hidden="true" />
                  <span>{welcome.localTime} EAT</span>
                </span>
                <span>·</span>
                <span className="uppercase tracking-wider">{String(welcome.role).replaceAll('_', ' ')}</span>
              </div>
              <h2
                id="ce-welcome-heading"
                className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-white"
              >
                {greetingText}, {welcome.displayName}
              </h2>
              {welcome.event && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-amber-100">
                  <Sparkles size={12} aria-hidden="true" />
                  <span>{welcome.event.title}</span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={dismissWelcome}
            aria-label="Close welcome message"
            className="rounded-lg p-1.5 text-white/80 hover:text-white hover:bg-white/15 transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {welcome.isBirthday && welcome.birthdayMessage && (
            <div className="ce-birthday-callout flex items-start gap-3">
              <Cake size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider">Birthday Wishes</p>
                <p className="text-sm font-semibold mt-0.5">{welcome.birthdayMessage}</p>
              </div>
            </div>
          )}

          <div>
            {welcome.messageTitle && (
              <h3 className="text-sm font-extrabold text-[var(--ht-text)]">
                {welcome.messageTitle}
              </h3>
            )}
            <p className="mt-1 text-sm text-[var(--ht-text-muted)] leading-relaxed">
              {welcome.message}
            </p>
          </div>

          {welcome.motivation && (
            <div className="ce-motivation-box space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ht-accent)]">
                <Quote size={12} aria-hidden="true" />
                <span>Daily Motivation</span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-[var(--ht-text)] leading-relaxed">
                &ldquo;{welcome.motivation}&rdquo;
              </p>
              {welcome.motivationAttribution && (
                <p className="text-[11px] text-[var(--ht-text-subtle)]">
                  — {welcome.motivationAttribution}
                </p>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[var(--ht-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void updatePreferences({
                    preferredLanguage: lang === 'sw' ? 'en' : 'sw',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] transition-colors"
              >
                <Languages size={14} aria-hidden="true" />
                <span>{lang === 'sw' ? 'Switch to English' : 'Badilisha Kiswahili'}</span>
              </button>

              {preferences && (
                <button
                  type="button"
                  onClick={() =>
                    void updatePreferences({
                      showWelcome: false,
                    }).then(dismissWelcome)
                  }
                  className="text-xs font-semibold text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] px-2 py-1.5"
                >
                  Hide on future logins
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={dismissWelcome}
              className="ce-primary-surface rounded-xl px-5 py-2 text-xs font-extrabold shadow-sm hover:opacity-95 transition-opacity"
            >
              Enter Workspace
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WelcomeWindow;
