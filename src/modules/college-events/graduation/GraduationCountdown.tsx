import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, GraduationCap, MapPin, Sparkles } from 'lucide-react';
const graduationHeroImg = new URL(
  '../../../assets/images/graduation_ceremony_hero_1797409182005.jpg',
  import.meta.url
).href;
import { formatNairobiDateTime, isQuietCelebrationPath } from '../countdown/countdown.engine';
import { LiveCountdown } from '../countdown/LiveCountdown';

export interface GraduationCountdownProps {
  title: string;
  academicYear?: string;
  description?: string | null;
  ceremonyDate: string;
  venue: string;
  registrationClosingDate?: string | null;
  flush?: boolean;
  actions?: React.ReactNode;
}

export function GraduationCountdown({
  title,
  academicYear,
  description,
  ceremonyDate,
  venue,
  registrationClosingDate,
  flush = false,
  actions,
}: GraduationCountdownProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [celebrated, setCelebrated] = useState(false);
  const [motionReduced, setMotionReduced] = useState(true);
  const confettiFiredRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    setMotionReduced(Boolean(mq?.matches));
  }, []);

  const triggerGentleConfetti = useCallback(async () => {
    if (typeof window === 'undefined' || motionReduced || isQuietCelebrationPath(window.location.pathname)) {
      return;
    }
    try {
      const mod = await import('canvas-confetti');
      const confetti = mod.default;
      confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.62 },
        colors: ['#102D50', '#E8B44A', '#1769AA', '#FFFFFF'],
        disableForReducedMotion: true,
      });
      setCelebrated(true);
    } catch {
      // Ignore if confetti unavailable in headless environment
    }
  }, [motionReduced]);

  const handleStatusChange = useCallback(
    (status: 'UPCOMING' | 'LIVE' | 'COMPLETED') => {
      if (status === 'LIVE' && !confettiFiredRef.current && !motionReduced) {
        confettiFiredRef.current = true;
        void triggerGentleConfetti();
      }
    },
    [motionReduced, triggerGentleConfetti]
  );

  return (
    <section
      className={flush ? 'grad-hero grad-hero--flush' : 'grad-hero'}
      aria-label="Graduation ceremony countdown"
    >
      {!imgFailed && (
        <img
          src={graduationHeroImg}
          alt="HIGHTECH COLLEGE graduates seated before the convocation pavilion"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="grad-hero-media"
        />
      )}
      <div className="grad-hero-scrim" aria-hidden="true" />

      <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#E8B44A]">
              <GraduationCap size={15} aria-hidden="true" />
              <span>
                Official Academic Congregation{academicYear ? ` · ${academicYear}` : ''}
              </span>
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.08]">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
              {description ||
                'Celebrate achievement, excellence, and new beginnings with the HIGHTECH COLLEGE graduating cohort.'}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-blue-100">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={15} className="text-[#E8B44A]" aria-hidden="true" />
                <span>
                  {formatNairobiDateTime(ceremonyDate, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} className="text-[#E8B44A]" aria-hidden="true" />
                <span>{venue}</span>
              </span>
            </div>

            {registrationClosingDate && (
              <p className="text-xs text-amber-200/90">
                Registration closes{' '}
                <strong className="font-bold text-white">
                  {formatNairobiDateTime(registrationClosingDate, {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </strong>
                . Countdown display is informational only and does not confirm academic eligibility.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {actions}
              {!motionReduced && (
                <button
                  type="button"
                  onClick={() => void triggerGentleConfetti()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 hover:bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{celebrated ? 'Celebrate Again' : 'Celebrate Class'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <LiveCountdown
              targetDate={ceremonyDate}
              timezone="Africa/Nairobi"
              variant="hero"
              liveLabel="Ceremony In Progress"
              completedLabel="Ceremony Concluded"
              showTimezone
              onStatusChange={handleStatusChange}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export default GraduationCountdown;
