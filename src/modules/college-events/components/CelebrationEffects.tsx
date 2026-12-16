import React from 'react';
import { Pause, Play } from 'lucide-react';
import { useCollegeEventContext } from './CollegeEventProvider';
import { isQuietCelebrationPath } from '../countdown/countdown.engine';

const CONFETTI_COLORS = ['gold', 'blue', 'crimson', 'emerald', 'navy'] as const;
const PARTICLE_INDICES = Array.from({ length: 20 }, (_, i) => i);
const BURST_INDICES = Array.from({ length: 8 }, (_, i) => i);

export function CelebrationEffects() {
  const ctx = useCollegeEventContext();
  const theme = ctx?.theme;
  const activeEvent = ctx?.primaryEvent;

  if (!ctx || !activeEvent || !theme) return null;
  if (ctx.activeResponse?.quietMode) return null;
  if (ctx.preferences && (!ctx.preferences.showCelebrations || !ctx.preferences.showAnimations)) {
    return null;
  }
  if (ctx.reducedMotion) return null;
  if (typeof window !== 'undefined' && isQuietCelebrationPath(window.location.pathname)) {
    return null;
  }

  const animationType = theme.animation !== 'NONE'
    ? theme.animation
    : theme.snowEnabled
    ? 'SNOW'
    : 'NONE';

  if (!theme.animationEnabled && !theme.snowEnabled) return null;
  if (animationType === 'NONE') return null;

  return (
    <>
      {!ctx.animationsPaused && (
        <div className="ce-effects-layer" aria-hidden="true">
          {animationType === 'SNOW' &&
            PARTICLE_INDICES.map((i) => {
              const sizeClass =
                i % 3 === 0 ? 'ce-snowflake--lg' : i % 2 === 0 ? 'ce-snowflake--md' : 'ce-snowflake--sm';
              return (
                <span
                  key={`snow-${i}`}
                  className={`ce-particle ce-anim--fall ce-lane-${i} ce-snowflake ${sizeClass}`}
                >
                  {i % 2 === 0 ? '❄' : '•'}
                </span>
              );
            })}

          {(animationType === 'CONFETTI' || animationType === 'GRADUATION') &&
            PARTICLE_INDICES.map((i) => {
              const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
              return (
                <span
                  key={`conf-${i}`}
                  className={`ce-particle ce-anim--fall ce-lane-${i} ce-confetti-chip ce-confetti-chip--${color}`}
                />
              );
            })}

          {animationType === 'CULTURAL' &&
            PARTICLE_INDICES.slice(0, 14).map((i) => (
              <span
                key={`cult-${i}`}
                className={`ce-particle ce-anim--fall ce-lane-${i} ce-cultural-ribbon ce-cultural-ribbon--ke`}
              />
            ))}

          {(animationType === 'BALLOONS' || animationType === 'HEARTS') &&
            PARTICLE_INDICES.slice(0, 12).map((i) => (
              <span
                key={`rise-${i}`}
                className={`ce-particle ce-anim--rise ce-lane-${(i * 2) % 20} text-lg`}
              >
                {animationType === 'HEARTS' ? '♥' : '🎈'}
              </span>
            ))}

          {(animationType === 'FLOWERS' || animationType === 'LEAVES') &&
            PARTICLE_INDICES.slice(0, 14).map((i) => (
              <span
                key={`bot-${i}`}
                className={`ce-particle ce-anim--fall ce-lane-${(i * 3) % 20} text-base`}
              >
                {animationType === 'FLOWERS' ? '✿' : '🍃'}
              </span>
            ))}

          {(animationType === 'STARS' || animationType === 'LIGHTS') &&
            BURST_INDICES.map((i) => (
              <span
                key={`tw-${i}`}
                className={`ce-particle ce-anim--twinkle ce-spot-${i} text-amber-300 text-lg`}
              >
                ✦
              </span>
            ))}

          {animationType === 'FIREWORKS' &&
            BURST_INDICES.map((i) => (
              <span
                key={`fw-${i}`}
                className={`ce-particle ce-anim--burst ce-spot-${i} text-amber-400 text-2xl`}
              >
                ✺
              </span>
            ))}
        </div>
      )}

      <div className="ce-effects-control">
        <button
          type="button"
          onClick={ctx.toggleAnimationsPaused}
          aria-label={ctx.animationsPaused ? 'Play celebration animation' : 'Pause celebration animation'}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)]/95 px-3 py-1.5 text-[11px] font-bold text-[var(--ht-text)] shadow-md backdrop-blur-sm hover:bg-[var(--ht-surface-muted)] transition-colors"
        >
          {ctx.animationsPaused ? <Play size={12} /> : <Pause size={12} />}
          <span>{ctx.animationsPaused ? 'Play Effects' : 'Pause Effects'}</span>
        </button>
      </div>
    </>
  );
}

export default CelebrationEffects;
