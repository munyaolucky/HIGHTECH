import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Link2,
  MapPin,
} from 'lucide-react';
import {
  buildCountdownIcs,
  calculateCountdown,
  computeCountdownHorizonProgress,
  formatNairobiDateTime,
  getCountdownStatus,
  isSafeCountdownUrl,
  sortCountdowns,
} from './countdown.engine';
import {
  COUNTDOWN_CATEGORY_LABELS,
  DEFAULT_COLLEGE_TIMEZONE,
  DEFAULT_LIVE_WINDOW_MS,
  type CollegeCountdown,
} from './countdown.types';
import { LiveCountdown } from './LiveCountdown';
import { graduationApi } from '../graduation/graduation.api';

const REMINDERS_STORAGE_KEY = 'hightech_saved_countdown_reminders_v1';
const HORIZON_WINDOW_DAYS = 90;
const INITIAL_GRID_COUNT = 3;

export interface FeaturedCountdownSectionProps {
  surface?: 'website' | 'student' | 'staff' | 'mobile';
  onOpenGraduation?: () => void;
  onOpenCalendar?: () => void;
  onOpenEvents?: () => void;
  initialCountdowns?: CollegeCountdown[];
}

function readSavedReminders(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function writeSavedReminders(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

function mergeCountdowns(
  featured: CollegeCountdown | null,
  list: CollegeCountdown[]
): CollegeCountdown[] {
  const byId = new Map<string, CollegeCountdown>();
  if (featured) byId.set(featured.id, featured);
  for (const item of list) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return sortCountdowns(Array.from(byId.values()));
}

function downloadCountdownIcs(countdown: CollegeCountdown, eventUrl?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const payload = buildCountdownIcs(countdown, eventUrl);
  const blob = new Blob([payload], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const safeSlug = (countdown.slug || countdown.title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `${safeSlug || 'hightech-event'}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
}

function formatShortTimezone(tz: string): string {
  if (tz === DEFAULT_COLLEGE_TIMEZONE) return 'East Africa Time';
  const parts = tz.split('/');
  return parts[parts.length - 1]?.replace(/_/g, ' ') || tz;
}

export function FeaturedCountdownSection({
  surface = 'website',
  onOpenGraduation,
  onOpenCalendar,
  onOpenEvents,
  initialCountdowns,
}: FeaturedCountdownSectionProps) {
  const hasInitial = Boolean(initialCountdowns && initialCountdowns.length > 0);
  const [items, setItems] = useState<CollegeCountdown[]>(() =>
    hasInitial ? sortCountdowns(initialCountdowns!) : []
  );
  const [loaded, setLoaded] = useState<boolean>(hasInitial);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    hasInitial ? sortCountdowns(initialCountdowns!)[0]?.id ?? null : null
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [useLocalTimezone, setUseLocalTimezone] = useState(false);
  const [viewerTimezone, setViewerTimezone] = useState<string>(DEFAULT_COLLEGE_TIMEZONE);
  const [feedbackMessage, setFeedbackMessage] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setSavedIds(readSavedReminders());
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) setViewerTimezone(detected);
    } catch {
      // Keep default East Africa Time
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hasInitial) return;
    let active = true;
    Promise.all([
      graduationApi.getFeaturedCountdown(surface).catch(() => null),
      graduationApi.getPublicCountdowns({ surface, limit: 12 }).catch(() => []),
    ]).then(([feat, list]) => {
      if (!active) return;
      const merged = mergeCountdowns(feat, Array.isArray(list) ? list : []);
      setItems(merged);
      setSelectedId((prev) => (prev && merged.some((m) => m.id === prev) ? prev : merged[0]?.id ?? null));
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [surface, hasInitial]);

  useEffect(() => {
    if (!feedbackMessage || typeof window === 'undefined') return;
    const timer = window.setTimeout(() => setFeedbackMessage(''), 3200);
    return () => window.clearTimeout(timer);
  }, [feedbackMessage]);

  useEffect(() => {
    if (!copiedId || typeof window === 'undefined') return;
    const timer = window.setTimeout(() => setCopiedId(null), 2400);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([key, count]) => ({
      key,
      label: COUNTDOWN_CATEGORY_LABELS[key as CollegeCountdown['category']] ?? key,
      count,
    }));
  }, [items]);

  const savedCount = useMemo(
    () => items.filter((item) => savedSet.has(item.id)).length,
    [items, savedSet]
  );

  const filteredItems = useMemo(() => {
    if (categoryFilter === 'SAVED') {
      return items.filter((item) => savedSet.has(item.id));
    }
    if (categoryFilter !== 'ALL') {
      return items.filter((item) => item.category === categoryFilter);
    }
    return items;
  }, [items, categoryFilter, savedSet]);

  if (!loaded || items.length === 0) {
    return null;
  }

  const activeIndexRaw = items.findIndex((item) => item.id === selectedId);
  const activeIndex = activeIndexRaw >= 0 ? activeIndexRaw : 0;
  const spotlight = items[activeIndex];
  const isDefaultFeatured = activeIndex === 0;

  const canSwitchTimezone = viewerTimezone !== (spotlight.timezone || DEFAULT_COLLEGE_TIMEZONE);
  const displayTimezone =
    useLocalTimezone && canSwitchTimezone
      ? viewerTimezone
      : spotlight.timezone || DEFAULT_COLLEGE_TIMEZONE;

  const status = getCountdownStatus(
    spotlight.targetDate,
    new Date(),
    spotlight.endDate ?? DEFAULT_LIVE_WINDOW_MS
  );
  const remaining = calculateCountdown(spotlight.targetDate);
  const horizonProgress = computeCountdownHorizonProgress(
    spotlight.targetDate,
    new Date(),
    HORIZON_WINDOW_DAYS
  );

  const horizonLabel =
    status === 'LIVE'
      ? 'Event is currently underway'
      : status === 'COMPLETED'
      ? 'Scheduled date has passed'
      : remaining.days === 0
      ? 'Starting in less than 24 hours'
      : remaining.days === 1
      ? '1 day remaining until start'
      : remaining.days > HORIZON_WINDOW_DAYS
      ? `${remaining.days} days ahead · tracking toward the 90-day mark`
      : `${remaining.days} days remaining · ${horizonProgress}% through the 90-day horizon`;

  const upcomingPool =
    categoryFilter === 'ALL'
      ? filteredItems.filter((item) => item.id !== spotlight.id)
      : filteredItems;
  const visibleUpcoming = showAllUpcoming
    ? upcomingPool
    : upcomingPool.slice(0, INITIAL_GRID_COUNT);
  const hiddenCount = Math.max(0, upcomingPool.length - INITIAL_GRID_COUNT);

  const isSpotlightSaved = savedSet.has(spotlight.id);

  const resolveEventShareUrl = (item: CollegeCountdown): string | undefined => {
    if (typeof window === 'undefined') return undefined;
    if (isSafeCountdownUrl(item.registrationUrl)) {
      return item.registrationUrl!.startsWith('/')
        ? `${window.location.origin}${item.registrationUrl}`
        : item.registrationUrl!;
    }
    if (item.category === 'GRADUATION') return `${window.location.origin}/graduation`;
    return `${window.location.origin}/events/calendar`;
  };

  const handleToggleReminder = (item: CollegeCountdown) => {
    setSavedIds((prev) => {
      const exists = prev.includes(item.id);
      const next = exists ? prev.filter((id) => id !== item.id) : [...prev, item.id];
      writeSavedReminders(next);
      setFeedbackMessage(
        exists
          ? `Removed reminder for ${item.title}.`
          : `Saved reminder for ${item.title} on this device.`
      );
      return next;
    });
  };

  const handleDownloadIcs = (item: CollegeCountdown) => {
    downloadCountdownIcs(item, resolveEventShareUrl(item));
    setFeedbackMessage(`Downloaded calendar invite for ${item.title}.`);
  };

  const handleCopyLink = async (item: CollegeCountdown) => {
    const shareUrl = resolveEventShareUrl(item);
    const shareText = `${item.title} — ${formatNairobiDateTime(
      item.targetDate,
      { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' },
      displayTimezone
    )}${shareUrl ? ` (${shareUrl})` : ''}`;

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl || shareText);
        setCopiedId(item.id);
        setFeedbackMessage(`Copied event link for ${item.title}.`);
        return;
      }
    } catch {
      // Fall through to honest inline notice
    }
    setFeedbackMessage('Copy is unavailable in this browser. Use Add to Calendar instead.');
  };

  const handleStepSpotlight = (direction: -1 | 1) => {
    if (items.length <= 1) return;
    const nextIdx = (activeIndex + direction + items.length) % items.length;
    setSelectedId(items[nextIdx].id);
  };

  const handleCategoryChange = (nextKey: string) => {
    setCategoryFilter(nextKey);
    setShowAllUpcoming(false);
    if (nextKey !== 'ALL') {
      const matches =
        nextKey === 'SAVED'
          ? items.filter((item) => savedSet.has(item.id))
          : items.filter((item) => item.category === nextKey);
      if (matches.length > 0 && !matches.some((m) => m.id === spotlight.id)) {
        setSelectedId(matches[0].id);
      }
    }
  };

  const safeRegistrationUrl = isSafeCountdownUrl(spotlight.registrationUrl)
    ? spotlight.registrationUrl!
    : null;

  return (
    <section
      className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5"
      aria-label="Featured upcoming HIGHTECH COLLEGE countdown"
    >
      <div className="grad-hero p-6 sm:p-9">
        {/* Top Meta & Spotlight Switcher Bar */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-white/15">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#E8B44A]">
            <span>{COUNTDOWN_CATEGORY_LABELS[spotlight.category] ?? spotlight.category}</span>
            <span aria-hidden="true" className="text-white/40">·</span>
            <span>{isDefaultFeatured ? 'Next Scheduled Milestone' : 'Selected Milestone'}</span>
            {spotlight.isOngoing && (
              <>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="text-emerald-300">Active Today</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSwitchTimezone && (
              <button
                type="button"
                onClick={() => setUseLocalTimezone((prev) => !prev)}
                aria-pressed={useLocalTimezone}
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-white/20 bg-white/5 hover:bg-white/15 px-3 py-1.5 text-xs font-medium text-blue-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B44A]"
              >
                <Globe size={13} aria-hidden="true" />
                <span>{useLocalTimezone ? 'Switch to Nairobi Time' : 'View in Local Time'}</span>
              </button>
            )}

            {items.length > 1 && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/5 p-0.5">
                <button
                  type="button"
                  onClick={() => handleStepSpotlight(-1)}
                  aria-label="Previous upcoming countdown"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white hover:bg-white/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B44A]"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span className="px-2 text-xs font-semibold text-blue-100 tabular-nums whitespace-nowrap">
                  {activeIndex + 1} / {items.length}
                </span>
                <button
                  type="button"
                  onClick={() => handleStepSpotlight(1)}
                  aria-label="Next upcoming countdown"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white hover:bg-white/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B44A]"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Main Split Spotlight */}
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3.5 min-w-0">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight text-balance">
              {spotlight.title}
            </h2>

            {spotlight.description && (
              <p className="text-sm text-blue-100/90 max-w-2xl leading-relaxed">
                {spotlight.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5 text-xs font-medium text-blue-100">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} className="text-[#E8B44A] shrink-0" aria-hidden="true" />
                <span>
                  {formatNairobiDateTime(
                    spotlight.targetDate,
                    {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    },
                    displayTimezone
                  )}
                </span>
              </span>
              {spotlight.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={14} className="text-[#E8B44A] shrink-0" aria-hidden="true" />
                  <span>{spotlight.location}</span>
                </span>
              )}
              <span className="text-blue-200/80">{formatShortTimezone(displayTimezone)}</span>
            </div>

            {/* Primary & Utility Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-3">
              {spotlight.category === 'GRADUATION' && onOpenGraduation ? (
                <button
                  type="button"
                  onClick={onOpenGraduation}
                  className="inline-flex items-center gap-2 min-h-[40px] rounded-lg bg-[#E8B44A] hover:bg-[#f2c361] px-4 py-2 text-xs font-bold text-[#102D50] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span>Open Graduation Hub</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              ) : safeRegistrationUrl ? (
                <a
                  href={safeRegistrationUrl}
                  className="inline-flex items-center gap-2 min-h-[40px] rounded-lg bg-[#E8B44A] hover:bg-[#f2c361] px-4 py-2 text-xs font-bold text-[#102D50] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span>View Event Details</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDownloadIcs(spotlight)}
                  className="inline-flex items-center gap-2 min-h-[40px] rounded-lg bg-[#E8B44A] hover:bg-[#f2c361] px-4 py-2 text-xs font-bold text-[#102D50] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <CalendarPlus size={14} aria-hidden="true" />
                  <span>Add to Calendar</span>
                </button>
              )}

              {(spotlight.category === 'GRADUATION' && onOpenGraduation) || safeRegistrationUrl ? (
                <button
                  type="button"
                  onClick={() => handleDownloadIcs(spotlight)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-white/25 bg-white/5 hover:bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B44A]"
                >
                  <CalendarPlus size={14} aria-hidden="true" />
                  <span>Add to Calendar</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => handleToggleReminder(spotlight)}
                aria-pressed={isSpotlightSaved}
                className={`inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B44A] ${
                  isSpotlightSaved
                    ? 'border-[#E8B44A] bg-[#E8B44A]/15 text-[#f6d07b]'
                    : 'border-white/25 bg-white/5 hover:bg-white/15 text-white'
                }`}
              >
                {isSpotlightSaved ? (
                  <BellRing size={14} aria-hidden="true" />
                ) : (
                  <Bell size={14} aria-hidden="true" />
                )}
                <span>{isSpotlightSaved ? 'Reminder Saved' : 'Remind Me'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyLink(spotlight)}
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-white/20 hover:bg-white/10 px-3.5 py-2 text-xs font-semibold text-blue-100 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B44A]"
              >
                {copiedId === spotlight.id ? (
                  <Check size={14} className="text-emerald-300" aria-hidden="true" />
                ) : (
                  <Link2 size={14} aria-hidden="true" />
                )}
                <span>{copiedId === spotlight.id ? 'Link Copied' : 'Copy Link'}</span>
              </button>

              {onOpenCalendar && (
                <button
                  type="button"
                  onClick={onOpenCalendar}
                  className="text-xs font-semibold text-blue-100 hover:text-white underline underline-offset-4 px-2 py-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B44A] rounded"
                >
                  Academic Calendar
                </button>
              )}

              {onOpenEvents && (
                <button
                  type="button"
                  onClick={onOpenEvents}
                  className="text-xs font-semibold text-blue-100 hover:text-white underline underline-offset-4 px-2 py-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B44A] rounded"
                >
                  All Events
                </button>
              )}
            </div>

            {feedbackMessage && (
              <p role="status" aria-live="polite" className="text-xs font-medium text-emerald-200 pt-1">
                {feedbackMessage}
              </p>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <LiveCountdown
              targetDate={spotlight.targetDate}
              endDate={spotlight.endDate}
              timezone={displayTimezone}
              variant="hero"
              showTimezone={false}
            />

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-blue-100/85">
                <span>{horizonLabel}</span>
                <span className="font-mono tabular-nums text-[#E8B44A] shrink-0">
                  {horizonProgress}%
                </span>
              </div>
              <progress
                className="grad-progress"
                value={horizonProgress}
                max={100}
                aria-label="Countdown horizon progress"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Schedule Strip with Category Filters & Quick Selection */}
      {items.length > 1 && (
        <div className="space-y-3.5">
          {(categories.length >= 2 || savedCount > 0 || hiddenCount > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {categories.length >= 2 || savedCount > 0 ? (
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="tablist"
                  aria-label="Filter upcoming college dates"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === 'ALL'}
                    onClick={() => handleCategoryChange('ALL')}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] ${
                      categoryFilter === 'ALL'
                        ? 'bg-[#102D50] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    All upcoming ({items.length})
                  </button>
                  {categories.length >= 2 &&
                    categories.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        role="tab"
                        aria-selected={categoryFilter === cat.key}
                        onClick={() => handleCategoryChange(cat.key)}
                        className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] ${
                          categoryFilter === cat.key
                            ? 'bg-[#102D50] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {cat.label} ({cat.count})
                      </button>
                    ))}
                  {savedCount > 0 && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={categoryFilter === 'SAVED'}
                      onClick={() => handleCategoryChange('SAVED')}
                      className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] ${
                        categoryFilter === 'SAVED'
                          ? 'bg-[#102D50] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      Saved ({savedCount})
                    </button>
                  )}
                </div>
              ) : (
                <div />
              )}

              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllUpcoming((prev) => !prev)}
                  className="text-xs font-bold text-[#153b70] dark:text-sky-300 hover:underline cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] rounded px-1 py-1"
                >
                  {showAllUpcoming ? 'Show fewer dates' : `Show all ${upcomingPool.length} upcoming`}
                </button>
              )}
            </div>
          )}

          {visibleUpcoming.length === 0 ? (
            <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] px-5 py-6 text-center text-xs text-[var(--ht-text-muted)]">
              No saved reminders in this view yet. Select <strong>Remind Me</strong> on any date to bookmark it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {visibleUpcoming.map((item) => {
                const isSelected = item.id === spotlight.id;
                const isSaved = savedSet.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border bg-[var(--ht-surface)] p-4 flex flex-col justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'border-[#1769AA] ring-1 ring-[#1769AA]/30'
                        : 'border-[var(--ht-border)] hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      aria-pressed={isSelected}
                      className="text-left space-y-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] rounded-md"
                    >
                      <p className="text-xs font-semibold text-[#1769AA] dark:text-sky-300">
                        {COUNTDOWN_CATEGORY_LABELS[item.category] ?? item.category}
                        {item.location ? ` · ${item.location}` : ''}
                      </p>
                      <h3 className="text-sm font-bold text-[var(--ht-text)] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--ht-text-muted)]">
                        {formatNairobiDateTime(item.targetDate, undefined, displayTimezone)}
                      </p>
                    </button>

                    <div className="pt-2.5 border-t border-[var(--ht-border)] flex items-center justify-between gap-2">
                      <LiveCountdown
                        targetDate={item.targetDate}
                        endDate={item.endDate}
                        timezone={displayTimezone}
                        variant="compact"
                      />

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleReminder(item)}
                          aria-label={
                            isSaved
                              ? `Remove reminder for ${item.title}`
                              : `Save reminder for ${item.title}`
                          }
                          aria-pressed={isSaved}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] ${
                            isSaved
                              ? 'border-[#1769AA] bg-[#1769AA]/10 text-[#1769AA] dark:text-sky-300'
                              : 'border-transparent text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isSaved ? <BellRing size={14} aria-hidden="true" /> : <Bell size={14} aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadIcs(item)}
                          aria-label={`Add ${item.title} to calendar`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                        >
                          <CalendarPlus size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default FeaturedCountdownSection;
