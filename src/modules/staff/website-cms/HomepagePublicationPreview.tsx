import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Eye,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import {
  isBannerPubliclyVisible,
  isWithinSchedule,
  type HomepageCmsConfig,
  type HomepageContentStatus,
} from '../../../../shared/homepageCms';
import SeasonalBannerBar from '../../../website/components/SeasonalBannerBar';
import {
  getGraduationCountdown,
  resolveHomepageGreeting,
  selectHighlightedEvents,
} from '../../../website/components/HomepageMoments';
import type { PublicEventSummary } from '../../../website/events/eventsApi';

interface HomepagePublicationPreviewProps {
  config: HomepageCmsConfig;
  availableEvents: PublicEventSummary[];
  onOpenPublicPreview?: (publicPath: string) => void;
}

export default function HomepagePublicationPreview({
  config,
  availableEvents,
  onOpenPublicPreview,
}: HomepagePublicationPreviewProps) {
  const [mode, setMode] = useState<'published' | 'draft'>('published');

  const now = useMemo(() => new Date(), [config]);

  const statusCounts = useMemo(() => {
    const counts: Record<HomepageContentStatus, number> = {
      DRAFT: 0,
      PENDING_APPROVAL: 0,
      PUBLISHED: 0,
      ARCHIVED: 0,
    };
    for (const banner of config.seasonalBanners) {
      const st: HomepageContentStatus = banner.status ?? 'PUBLISHED';
      counts[st] += 1;
    }
    return counts;
  }, [config.seasonalBanners]);

  const previewIntake = useMemo(() => {
    if (mode === 'draft') {
      return config.intakeBanner.enabled ? config.intakeBanner : null;
    }
    return isWithinSchedule(
      config.intakeBanner.enabled,
      config.intakeBanner.startDate,
      config.intakeBanner.endDate,
      now
    )
      ? config.intakeBanner
      : null;
  }, [config.intakeBanner, mode, now]);

  const previewBanners = useMemo(() => {
    const filtered =
      mode === 'draft'
        ? config.seasonalBanners.filter((b) => (b.status ?? 'PUBLISHED') !== 'ARCHIVED')
        : config.seasonalBanners.filter((b) => isBannerPubliclyVisible(b, now));
    return [...filtered].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }, [config.seasonalBanners, mode, now]);

  const previewGreeting = useMemo(
    () => resolveHomepageGreeting(now, config.greeting),
    [now, config.greeting]
  );

  const previewCountdown = useMemo(() => {
    if (!config.graduation.enabled || !config.graduation.ceremonyDate.trim()) return null;
    return getGraduationCountdown(config.graduation.ceremonyDate, now);
  }, [config.graduation.enabled, config.graduation.ceremonyDate, now]);

  const highlightedEvents = useMemo(
    () => selectHighlightedEvents(availableEvents, config.eventHighlights),
    [availableEvents, config.eventHighlights]
  );

  const approvedTestimonialsCount = config.testimonials.filter((t) => t.approved).length;
  const pendingTestimonialsCount = config.testimonials.length - approvedTestimonialsCount;

  return (
    <section
      aria-label="Homepage publication workflow preview"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm"
    >
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-[#153b70] dark:text-blue-400" />
          <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
            Publication Workflow Preview
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Preview mode"
            className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-[11px] font-bold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'published'}
              onClick={() => setMode('published')}
              className={`rounded-lg px-3 py-1.5 transition ${
                mode === 'published'
                  ? 'bg-[#153b70] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Live Published
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'draft'}
              onClick={() => setMode('draft')}
              className={`rounded-lg px-3 py-1.5 transition ${
                mode === 'draft'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Draft &amp; Pending
            </button>
          </div>

          {onOpenPublicPreview && (
            <button
              type="button"
              onClick={() => onOpenPublicPreview('/')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-[#153b70] dark:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Live Site</span>
            </button>
          )}
        </div>
      </div>

      {/* Workflow Status Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Draft</div>
          <div className="text-lg font-black text-slate-800 dark:text-slate-100 tabular-nums">
            {statusCounts.DRAFT}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Pending Review
          </div>
          <div className="text-lg font-black text-amber-800 dark:text-amber-200 tabular-nums">
            {statusCounts.PENDING_APPROVAL}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Published
          </div>
          <div className="text-lg font-black text-emerald-800 dark:text-emerald-200 tabular-nums">
            {statusCounts.PUBLISHED}
          </div>
        </div>
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            Archived
          </div>
          <div className="text-lg font-black text-rose-800 dark:text-rose-200 tabular-nums">
            {statusCounts.ARCHIVED}
          </div>
        </div>
      </div>

      {/* Live Preview Canvas */}
      <div className="p-5 space-y-4">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {mode === 'published'
            ? 'Showing exactly what public visitors see right now from /api/website/public-homepage (only PUBLISHED & schedule-active items).'
            : 'Showing draft, pending-approval, and enabled items before publication sign-off.'}
        </div>

        {/* Banner & Announcement Preview */}
        {previewIntake || previewBanners.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
            <SeasonalBannerBar
              intakeBanner={previewIntake}
              seasonalBanners={previewBanners}
              onNavigate={() => {}}
              onOpenPortalModal={() => {}}
            />
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40 p-4 text-xs text-slate-500 dark:text-slate-400">
            No {mode === 'published' ? 'published schedule-active' : 'active draft or pending'} intake or seasonal banners to display.
          </div>
        )}

        {/* Greeting, Countdown & Highlights Preview Grid */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Greeting Card Preview */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-gradient-to-br from-[#f5ebdd] via-white to-red-50/70 dark:from-slate-900 dark:via-[#0d203c] dark:to-slate-900 p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#d92332] dark:text-red-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Greeting Card</span>
            </div>
            {previewGreeting ? (
              <>
                <div className="text-sm font-black text-[#153b70] dark:text-white">
                  {previewGreeting.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  {previewGreeting.message}
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hidden (automatic holiday greetings disabled and no override set).
              </p>
            )}
          </div>

          {/* Graduation Countdown Preview */}
          <div className="rounded-xl border border-blue-900/30 bg-gradient-to-br from-[#153b70] to-[#07162c] p-4 text-white space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Graduation Countdown</span>
            </div>
            {previewCountdown ? (
              <>
                <div className="text-sm font-black">{config.graduation.title}</div>
                <div className="text-xs text-blue-100 tabular-nums">
                  {previewCountdown.days}d {previewCountdown.hours}h {previewCountdown.minutes}m &middot;{' '}
                  {config.graduation.ceremonyDate.slice(0, 10)}
                </div>
              </>
            ) : (
              <p className="text-xs text-blue-100/80">
                Hidden until graduation countdown is enabled with a valid YYYY-MM-DD date.
              </p>
            )}
          </div>

          {/* Events & Testimonials Summary */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#153b70] dark:text-blue-400">
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Highlights &amp; Testimonials</span>
            </div>
            <div className="text-xs text-slate-700 dark:text-slate-200">
              <strong>Event Highlights:</strong>{' '}
              {config.eventHighlights.enabled
                ? `${highlightedEvents.length} shown (max ${config.eventHighlights.maxEvents}, ${config.eventHighlights.featuredEventIds.length} pinned)`
                : 'Hidden'}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                <strong>Testimonials:</strong> {approvedTestimonialsCount} published
                {pendingTestimonialsCount > 0 ? ` · ${pendingTestimonialsCount} pending` : ''}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
