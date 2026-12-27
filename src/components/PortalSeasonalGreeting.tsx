import React, { useMemo, useState } from 'react';
import { CalendarHeart, Gift, Sparkles, X } from 'lucide-react';

export interface PortalSeasonalMessage {
  key: string;
  label: string;
  title: string;
  message: string;
  tone: 'festive' | 'newyear' | 'national' | 'special';
}

export function resolvePortalSeasonalGreeting(date: Date = new Date()): PortalSeasonalMessage | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (month === 12 && day >= 20) {
    return {
      key: 'christmas',
      label: 'Season’s Greetings',
      title: 'Merry Christmas!',
      message:
        'Wishing our students, staff, parents and partners a peaceful Christmas and a joyful festive season from HIGHTECH INTERNATIONAL COLLEGE.',
      tone: 'festive',
    };
  }

  if (month === 1 && day <= 7) {
    return {
      key: 'newyear',
      label: 'New Year',
      title: 'Happy New Year!',
      message:
        'A new year brings new opportunities to learn, innovate and succeed. Welcome back to HIGHTECH INTERNATIONAL COLLEGE.',
      tone: 'newyear',
    };
  }

  if (month === 2 && day === 14) {
    return {
      key: 'valentine',
      label: 'Community Spirit',
      title: "Happy Valentine's Day!",
      message: 'Let kindness, friendship and a passion for learning make today special.',
      tone: 'special',
    };
  }

  if (month === 5 && day === 1) {
    return {
      key: 'labour',
      label: 'National Holiday',
      title: 'Happy Labour Day!',
      message:
        'Today we recognise the dedication and hard work of every member of our college community.',
      tone: 'national',
    };
  }

  if (month === 6 && day === 1) {
    return {
      key: 'madaraka',
      label: 'Kenya National Day',
      title: 'Happy Madaraka Day!',
      message:
        "Celebrating Kenya's journey, our shared responsibility and the promise of a brighter future.",
      tone: 'national',
    };
  }

  if (month === 10 && day === 10) {
    return {
      key: 'huduma',
      label: 'Kenya National Day',
      title: 'Happy Huduma Day!',
      message:
        'Celebrating service, responsibility and the people who help our communities grow.',
      tone: 'national',
    };
  }

  if (month === 10 && day === 20) {
    return {
      key: 'mashujaa',
      label: 'Kenya National Day',
      title: 'Happy Mashujaa Day!',
      message:
        'Honouring the courage and contribution of those who have helped shape our nation.',
      tone: 'national',
    };
  }

  if (month === 12 && day === 12) {
    return {
      key: 'jamhuri',
      label: 'Kenya National Day',
      title: 'Happy Jamhuri Day!',
      message: "Celebrating Kenya's independence and our shared commitment to progress.",
      tone: 'national',
    };
  }

  return null;
}

interface PortalSeasonalGreetingProps {
  className?: string;
  compact?: boolean;
}

const TONE_STYLES: Record<
  PortalSeasonalMessage['tone'],
  { container: string; iconWrap: string; label: string; button: string }
> = {
  festive: {
    container:
      'border-emerald-200/80 bg-gradient-to-r from-[#0d3b2e] via-[#134e3e] to-[#0d2d4f] text-white dark:border-emerald-800/70',
    iconWrap: 'bg-amber-300/20 text-amber-200 ring-1 ring-amber-200/30',
    label: 'text-amber-200',
    button: 'text-emerald-100/80 hover:bg-white/15 hover:text-white',
  },
  newyear: {
    container:
      'border-blue-200/80 bg-gradient-to-r from-[#0a2d5e] via-[#144382] to-[#1a3f6e] text-white dark:border-blue-800/70',
    iconWrap: 'bg-amber-300/20 text-amber-200 ring-1 ring-amber-200/30',
    label: 'text-amber-200',
    button: 'text-blue-100/80 hover:bg-white/15 hover:text-white',
  },
  national: {
    container:
      'border-slate-200 bg-gradient-to-r from-[#0f274a] via-[#183863] to-[#14452f] text-white dark:border-slate-700',
    iconWrap: 'bg-white/15 text-amber-200 ring-1 ring-white/25',
    label: 'text-amber-200',
    button: 'text-slate-100/80 hover:bg-white/15 hover:text-white',
  },
  special: {
    container:
      'border-rose-200/80 bg-gradient-to-r from-[#5d1a31] via-[#75203f] to-[#102d50] text-white dark:border-rose-900/70',
    iconWrap: 'bg-white/15 text-rose-100 ring-1 ring-white/25',
    label: 'text-rose-100',
    button: 'text-rose-100/80 hover:bg-white/15 hover:text-white',
  },
};

export default function PortalSeasonalGreeting({
  className = '',
  compact = false,
}: PortalSeasonalGreetingProps) {
  const now = useMemo(() => new Date(), []);
  const greeting = useMemo(() => resolvePortalSeasonalGreeting(now), [now]);
  const storageKey = greeting
    ? `ht_portal_seasonal_dismissed_${greeting.key}_${now.getFullYear()}`
    : '';

  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!storageKey || typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  if (!greeting || dismissed) return null;

  const styles = TONE_STYLES[greeting.tone];
  const Icon =
    greeting.tone === 'festive'
      ? Gift
      : greeting.tone === 'newyear'
        ? Sparkles
        : CalendarHeart;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <aside
      role="status"
      aria-label={`${greeting.label}: ${greeting.title}`}
      className={`no-print relative overflow-hidden rounded-2xl border shadow-sm ${styles.container} ${
        compact ? 'px-4 py-3' : 'px-5 py-4'
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.iconWrap}`}
          >
            <Icon size={18} aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className={`text-[11px] font-bold uppercase tracking-wider ${styles.label}`}>
              {greeting.label}
            </p>
            <p className="text-sm sm:text-base font-extrabold tracking-tight text-white">
              {greeting.title}
            </p>
            <p className="text-xs sm:text-[13px] leading-relaxed text-white/90 max-w-3xl">
              {greeting.message}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss seasonal greeting"
          className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${styles.button}`}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
