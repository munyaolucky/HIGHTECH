import React from 'react';
import { Award, Flame, Heart, Leaf, MoonStar } from 'lucide-react';
import {
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../../config/branding';
import { useActiveCelebration } from '../hooks/useActiveCelebration';

interface FestiveLogoProps {
  variant?: 'website' | 'sidebar' | 'loading';
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
  overlayOverride?: string;
}

function SantaHatSvg({ large = false }: { large?: boolean }) {
  return (
    <svg
      viewBox="0 0 36 28"
      aria-hidden="true"
      className={large ? 'ce-santa-hat-overlay ce-santa-hat-overlay--lg' : 'ce-santa-hat-overlay'}
    >
      {/* Festive Crimson Cap */}
      <path
        d="M5 19 C7 7, 19 3, 30 9 C26 11, 24 15, 25 19 Z"
        fill="#dc2626"
        stroke="#7f1d1d"
        strokeWidth="1.2"
      />
      {/* White Fur Trim */}
      <rect x="3" y="18" width="24" height="6" rx="3" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.9" />
      {/* Fluffy Pom-Pom */}
      <circle cx="31" cy="10" r="4" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.9" />
    </svg>
  );
}

export function FestiveLogo({
  variant = 'website',
  size = 'md',
  compact = false,
  overlayOverride,
}: FestiveLogoProps) {
  const { theme, primaryEvent } = useActiveCelebration();
  const overlay = overlayOverride ?? theme?.logoOverlay ?? 'NONE';

  const boxSizeClass =
    size === 'lg'
      ? 'h-16 sm:h-20 rounded-xl px-2.5 py-1.5'
      : variant === 'sidebar' && size === 'sm'
      ? compact
        ? 'h-9 w-12 rounded-lg px-1 py-0.5'
        : 'h-10 rounded-lg px-1.5 py-0.5'
      : variant === 'sidebar'
      ? 'h-12 rounded-xl px-2 py-1'
      : 'h-10 sm:h-11 rounded-lg px-1.5 py-0.5';

  const imgSizeClass =
    size === 'lg'
      ? 'h-full w-auto max-w-[120px] object-contain'
      : variant === 'sidebar' && size === 'sm'
      ? compact
        ? 'h-full w-full object-contain'
        : 'h-full w-auto max-w-[58px] object-contain'
      : variant === 'sidebar'
      ? 'h-full w-auto max-w-[70px] object-contain'
      : 'h-full w-auto max-w-[68px] sm:max-w-[74px] object-contain';

  const surfaceClass =
    variant === 'sidebar'
      ? 'bg-white border border-slate-200/80 dark:border-white/20 shadow-sm'
      : 'bg-white border border-slate-200/60 dark:border-white/20 shadow-sm';

  return (
    <div
      className={`ce-logo-wrap ${boxSizeClass} ${surfaceClass} ${
        primaryEvent && overlay !== 'NONE' ? 'ce-logo-badge-ring' : ''
      }`}
    >
      <img
        src={COLLEGE_LOGO_SRC}
        alt={COLLEGE_LOGO_ALT}
        width={COLLEGE_LOGO_WIDTH}
        height={COLLEGE_LOGO_HEIGHT}
        className={imgSizeClass}
        decoding="async"
      />

      {overlay === 'SANTA_HAT' && <SantaHatSvg large={size === 'lg'} />}

      {overlay === 'GRADUATION_CAP' && (
        <span className="ce-corner-emblem-overlay rounded-full bg-amber-400 text-[#0f2544] flex items-center justify-center">
          <Award size={12} aria-hidden="true" />
        </span>
      )}

      {overlay === 'KENYA_RIBBON' && (
        <span
          aria-hidden="true"
          className="ce-corner-emblem-overlay rounded-sm overflow-hidden border border-white ce-cultural-ribbon--ke"
        />
      )}

      {overlay === 'ANNIVERSARY_LAUREL' && (
        <span className="ce-corner-emblem-overlay rounded-full bg-amber-500 text-white flex items-center justify-center">
          <Award size={11} aria-hidden="true" />
        </span>
      )}

      {overlay === 'CRESCENT_STARS' && (
        <span className="ce-corner-emblem-overlay rounded-full bg-emerald-600 text-amber-200 flex items-center justify-center">
          <MoonStar size={11} aria-hidden="true" />
        </span>
      )}

      {overlay === 'ECO_LEAF' && (
        <span className="ce-corner-emblem-overlay rounded-full bg-emerald-600 text-white flex items-center justify-center">
          <Leaf size={11} aria-hidden="true" />
        </span>
      )}

      {overlay === 'HEART_BADGE' && (
        <span className="ce-corner-emblem-overlay rounded-full bg-rose-600 text-white flex items-center justify-center">
          <Heart size={10} aria-hidden="true" />
        </span>
      )}

      {overlay === 'FLAME_TORCH' && (
        <span className="ce-corner-emblem-overlay rounded-full bg-amber-500 text-slate-950 flex items-center justify-center">
          <Flame size={11} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}

export default FestiveLogo;
