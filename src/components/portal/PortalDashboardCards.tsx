import type { ElementType, ReactNode } from 'react';

export type PortalMetricTone =
  | 'blue'
  | 'sky'
  | 'emerald'
  | 'teal'
  | 'amber'
  | 'rose'
  | 'indigo';

const METRIC_TONE_CLASSES: Record<PortalMetricTone, string> = {
  blue: 'bg-blue-50 text-[#1769AA] ring-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-900/60',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-900/60',
  emerald:
    'bg-emerald-50 text-[#047857] ring-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900/60',
  teal: 'bg-teal-50 text-teal-700 ring-teal-100 dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-900/60',
  amber:
    'bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-900/60',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900/60',
  indigo:
    'bg-indigo-50 text-indigo-700 ring-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-900/60',
};

const QUICK_TILE_TONE_CLASSES: Record<PortalMetricTone, string> = {
  blue: 'bg-blue-50/90 text-[#1769AA] group-hover:bg-[#1769AA] group-hover:text-white dark:bg-blue-950/60 dark:text-blue-300 dark:group-hover:bg-blue-600 dark:group-hover:text-white',
  sky: 'bg-sky-50/90 text-sky-700 group-hover:bg-sky-600 group-hover:text-white dark:bg-sky-950/60 dark:text-sky-300 dark:group-hover:bg-sky-600 dark:group-hover:text-white',
  emerald:
    'bg-emerald-50/90 text-[#047857] group-hover:bg-[#047857] group-hover:text-white dark:bg-emerald-950/60 dark:text-emerald-300 dark:group-hover:bg-emerald-600 dark:group-hover:text-white',
  teal: 'bg-teal-50/90 text-teal-700 group-hover:bg-teal-600 group-hover:text-white dark:bg-teal-950/60 dark:text-teal-300 dark:group-hover:bg-teal-600 dark:group-hover:text-white',
  amber:
    'bg-amber-50/90 text-amber-700 group-hover:bg-amber-600 group-hover:text-white dark:bg-amber-950/60 dark:text-amber-300 dark:group-hover:bg-amber-600 dark:group-hover:text-white',
  rose: 'bg-rose-50/90 text-rose-700 group-hover:bg-rose-600 group-hover:text-white dark:bg-rose-950/60 dark:text-rose-300 dark:group-hover:bg-rose-600 dark:group-hover:text-white',
  indigo:
    'bg-indigo-50/90 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950/60 dark:text-indigo-300 dark:group-hover:bg-indigo-600 dark:group-hover:text-white',
};

export interface PortalHeroBannerProps {
  variant?: 'admin' | 'student';
  eyebrow?: string;
  title: string;
  subtitle: string;
  portalLabel?: string;
  backgroundImage?: string;
  imageAlt?: string;
  actions?: ReactNode;
  footerMeta?: ReactNode;
}

export function PortalHeroBanner({
  variant = 'admin',
  eyebrow,
  title,
  subtitle,
  portalLabel,
  backgroundImage,
  imageAlt = 'HIGHTECH INTERNATIONAL COLLEGE campus',
  actions,
  footerMeta,
}: PortalHeroBannerProps) {
  const baseBg = variant === 'student' ? 'bg-[#064e3b]' : 'bg-[#0b2949]';
  const scrimClass =
    variant === 'student'
      ? 'bg-gradient-to-r from-[#064e3b]/95 via-[#047857]/85 to-[#0b335c]/35'
      : 'bg-gradient-to-r from-[#09274a]/95 via-[#0e3f73]/85 to-[#0e3f73]/30';
  const eyebrowClass =
    variant === 'student' ? 'text-emerald-200' : 'text-[#fbc52e]';

  return (
    <section
      className={`portal-panel relative overflow-hidden rounded-2xl ${baseBg} text-white border border-slate-900/10 dark:border-slate-700/60`}
    >
      {backgroundImage && (
        <img
          src={backgroundImage}
          alt={imageAlt}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      )}
      <div className={`absolute inset-0 ${scrimClass}`} aria-hidden="true" />

      <div className="relative z-10 flex flex-col gap-5 p-6 sm:p-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-2">
          {eyebrow && (
            <p className={`text-[11px] font-bold uppercase tracking-wider ${eyebrowClass}`}>
              {eyebrow}
            </p>
          )}
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-white">
            {title}
          </h1>
          <p className="text-sm text-white/85 leading-relaxed">{subtitle}</p>
          {actions && <div className="pt-2 flex flex-wrap items-center gap-2.5">{actions}</div>}
        </div>

        <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2.5 shrink-0">
          {portalLabel && (
            <span className="inline-flex items-center rounded-full bg-[#059669] px-3.5 py-1 text-xs font-bold text-white shadow-sm whitespace-nowrap">
              {portalLabel}
            </span>
          )}
          {footerMeta && (
            <div className="text-[11px] font-medium text-white/80 whitespace-nowrap">
              {footerMeta}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export interface PortalMetricTileProps {
  label: string;
  value: string | number;
  icon: ElementType;
  tone?: PortalMetricTone;
  description?: string;
  onClick?: () => void;
}

export function PortalMetricTile({
  label,
  value,
  icon: Icon,
  tone = 'blue',
  description,
  onClick,
}: PortalMetricTileProps) {
  const iconTone = METRIC_TONE_CLASSES[tone];
  const content = (
    <>
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${iconTone}`}
        aria-hidden="true"
      >
        <Icon size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
          {label}
        </p>
        <p className="mt-0.5 text-xl sm:text-2xl font-extrabold tracking-tight text-[#102D50] dark:text-white tabular-nums truncate">
          {value}
        </p>
        {description && (
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {description}
          </p>
        )}
      </div>
    </>
  );

  const sharedClasses =
    'portal-card flex w-full items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white px-4 py-4 text-left transition-colors dark:border-slate-800 dark:bg-slate-900';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${sharedClasses} hover:border-[#1769AA]/60 dark:hover:border-blue-500/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40`}
      >
        {content}
      </button>
    );
  }

  return <div className={sharedClasses}>{content}</div>;
}

export interface PortalQuickTileProps {
  label: string;
  icon: ElementType;
  tone?: PortalMetricTone;
  onClick: () => void;
  title?: string;
}

export function PortalQuickTile({
  label,
  icon: Icon,
  tone = 'blue',
  onClick,
  title,
}: PortalQuickTileProps) {
  const toneClass = QUICK_TILE_TONE_CLASSES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      className="group flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-3 text-center transition-all hover:border-[#1769AA]/40 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-blue-500/40 dark:hover:bg-slate-800"
    >
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${toneClass}`}
        aria-hidden="true"
      >
        <Icon size={19} />
      </span>
      <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-[#102D50] dark:text-slate-100">
        {label}
      </span>
    </button>
  );
}
