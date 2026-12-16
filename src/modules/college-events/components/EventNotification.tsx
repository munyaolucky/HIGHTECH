import React, { useState } from 'react';
import { Bell, Check, SlidersHorizontal, X } from 'lucide-react';
import { useWelcomeExperience } from '../hooks/useWelcomeExperience';

export function EventNotification() {
  const { preferences, updatePreferences, openWelcome } = useWelcomeExperience();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!preferences) {
    return null;
  }

  const handleToggle = async (
    key:
      | 'showWelcome'
      | 'showCelebrations'
      | 'showAnimations'
      | 'showMotivation'
      | 'showBirthdayGreetings'
      | 'reducedMotion'
  ) => {
    setSaving(true);
    try {
      await updatePreferences({ [key]: !preferences[key] });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ht-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[var(--ht-surface-subtle)] text-[var(--ht-accent)] flex items-center justify-center">
            <Bell size={16} aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[var(--ht-text)]">
              Celebrations &amp; Welcome Preferences
            </h3>
            <p className="text-xs text-[var(--ht-text-muted)]">
              Personalise seasonal branding, welcome greetings, animations, and birthday wishes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openWelcome}
            className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] transition-colors"
          >
            Open Welcome Card
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ht-primary)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95 transition-opacity"
          >
            {open ? <X size={14} /> : <SlidersHorizontal size={14} />}
            <span>{open ? 'Hide Controls' : 'Customise'}</span>
          </button>
        </div>
      </div>

      {open && (
        <div className="pt-3 border-t border-[var(--ht-border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {(
            [
              { key: 'showCelebrations', label: 'Seasonal Celebration Themes' },
              { key: 'showWelcome', label: 'Personalised Login Welcome' },
              { key: 'showAnimations', label: 'Snow & Confetti Effects' },
              { key: 'showMotivation', label: 'Daily Motivation Card' },
              { key: 'showBirthdayGreetings', label: 'Opt-In Birthday Greeting' },
              { key: 'reducedMotion', label: 'Reduced Motion Accessibility' },
            ] as const
          ).map((item) => {
            const active = preferences[item.key];
            return (
              <button
                key={item.key}
                type="button"
                disabled={saving}
                onClick={() => void handleToggle(item.key)}
                aria-pressed={active}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold text-left transition-colors ${
                  active
                    ? 'border-[var(--ht-accent)] bg-[var(--ht-info-soft)] text-[var(--ht-text)]'
                    : 'border-[var(--ht-border)] bg-[var(--ht-surface-muted)] text-[var(--ht-text-muted)]'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-md ${
                    active
                      ? 'bg-[var(--ht-accent)] text-white'
                      : 'bg-[var(--ht-surface)] border border-[var(--ht-border)]'
                  }`}
                >
                  {active && <Check size={12} />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default EventNotification;
