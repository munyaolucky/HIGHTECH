import React from 'react';
import { Award, Flame, GraduationCap, Heart, Leaf, MoonStar } from 'lucide-react';
import { useActiveCelebration } from '../hooks/useActiveCelebration';

interface FestiveLogoProps {
  variant?: 'website' | 'sidebar' | 'loading';
  size?: 'sm' | 'md' | 'lg';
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
  overlayOverride,
}: FestiveLogoProps) {
  const { theme, primaryEvent } = useActiveCelebration();
  const overlay = overlayOverride ?? theme?.logoOverlay ?? 'NONE';

  const boxSizeClass =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : variant === 'sidebar'
      ? 'w-9 h-9 rounded-lg'
      : 'w-10 h-11 rounded-lg';

  const iconSize = size === 'lg' ? 30 : variant === 'sidebar' ? 20 : 24;

  const surfaceClass =
    variant === 'sidebar'
      ? 'bg-[#f5ebdd] text-[#0f2544]'
      : 'bg-gradient-to-br from-[#254878] to-[#10294f] text-white shadow-sm';

  return (
    <div
      className={`ce-logo-wrap ${boxSizeClass} ${surfaceClass} ${
        primaryEvent && overlay !== 'NONE' ? 'ce-logo-badge-ring' : ''
      }`}
    >
      <GraduationCap size={iconSize} strokeWidth={2} aria-hidden="true" />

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
