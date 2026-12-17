import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Eye,
  Filter,
  MoonStar,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  collegeEventsApi,
  type CollegeEventDTO,
  type EventCategory,
} from '../services/events.api';
import { useCollegeEventContext } from '../components/CollegeEventProvider';

const CATEGORIES: Array<'ALL' | EventCategory> = [
  'ALL',
  'NATIONAL',
  'INTERNATIONAL',
  'RELIGIOUS',
  'CULTURAL',
  'ACADEMIC',
  'COLLEGE',
  'PERSONAL',
  'SPORTS',
  'AWARENESS',
  'SEASONAL',
];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const STATUS_BADGE_CLASS: Record<string, string> = {
  ACTIVE: 'ht-badge ht-badge--success',
  SCHEDULED: 'ht-badge ht-badge--info',
  DRAFT: 'ht-badge ht-badge--warning',
  PAUSED: 'ht-badge ht-badge--neutral',
  COMPLETED: 'ht-badge ht-badge--neutral',
  CANCELLED: 'ht-badge ht-badge--danger',
};

export function EventCalendarPage({ embedded = false }: { embedded?: boolean }) {
  const ctx = useCollegeEventContext();
  const currentYear = new Date().getFullYear();

  const [year, setYear] = useState<number>(currentYear);
  const [month, setMonth] = useState<number>(0); // 0 = All Months
  const [category, setCategory] = useState<'ALL' | EventCategory>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [events, setEvents] = useState<CollegeEventDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activePreviewDate, setActivePreviewDate] = useState<string | null>(null);

  const loadCalendar = async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await collegeEventsApi.getCalendar({
        year,
        month: month > 0 ? month : undefined,
        category: category !== 'ALL' ? category : undefined,
      });
      setEvents(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load observance calendar.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCalendar();
  }, [year, month, category]);

  const eventsByMonth = useMemo(() => {
    const grouped = new Map<number, CollegeEventDTO[]>();
    for (let m = 1; m <= 12; m++) grouped.set(m, []);
    for (const ev of events) {
      const m = Number(ev.startDate.slice(5, 7));
      if (m >= 1 && m <= 12) {
        grouped.get(m)!.push(ev);
      }
    }
    return grouped;
  }, [events]);

  const handlePreviewDate = (dateKey: string) => {
    setActivePreviewDate(dateKey);
    ctx?.setPreviewDate(dateKey);
  };

  const handleResetPreview = () => {
    setActivePreviewDate(null);
    ctx?.setPreviewDate(undefined);
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="ht-page-header">
          <div>
            <div className="ht-breadcrumbs">Campus Branding · Africa/Nairobi</div>
            <h1 className="ht-page-header__title">Annual Celebrations &amp; Observance Calendar</h1>
            <p className="ht-page-header__desc">
              Kenyan national holidays, movable Easter &amp; lunar observances, academic milestones,
              and seasonal branding schedules.
            </p>
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="ht-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ht-text-muted)]">
            <Filter size={14} aria-hidden="true" />
            <span>Filters:</span>
          </div>

          <select
            aria-label="Filter by year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="ht-input w-auto min-w-[96px]"
          >
            {[currentYear - 1, currentYear, currentYear + 1, currentYear + 2].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="ht-input w-auto min-w-[140px]"
          >
            <option value={0}>All Months</option>
            {MONTH_NAMES.map((label, idx) => (
              <option key={label} value={idx + 1}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'ALL' | EventCategory)}
            className="ht-input w-auto min-w-[155px]"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activePreviewDate && (
            <button
              type="button"
              onClick={handleResetPreview}
              className="ht-button ht-button--sm ht-button--secondary"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Exit Preview ({activePreviewDate})</span>
            </button>
          )}

          <div className="inline-flex rounded-xl border border-[var(--ht-border)] overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 text-xs font-bold ${
                viewMode === 'grid'
                  ? 'bg-[var(--ht-primary)] text-white'
                  : 'bg-[var(--ht-surface)] text-[var(--ht-text-muted)]'
              }`}
            >
              Monthly Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs font-bold ${
                viewMode === 'list'
                  ? 'bg-[var(--ht-primary)] text-white'
                  : 'bg-[var(--ht-surface)] text-[var(--ht-text-muted)]'
              }`}
            >
              Chronological Table
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadCalendar()}
            className="ht-button ht-button--sm ht-button--secondary"
            aria-label="Refresh observance calendar"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="ht-alert ht-alert--danger" role="alert">
          <span className="text-xs font-semibold">{error}</span>
        </div>
      )}

      {loading ? (
        <div className="ht-card p-6 text-xs font-semibold text-[var(--ht-text-muted)]">
          Loading Kenyan &amp; HIGHTECH observance calendar...
        </div>
      ) : events.length === 0 ? (
        <div className="ht-empty-state">
          <div className="ht-empty-state__icon">
            <CalendarIcon size={20} aria-hidden="true" />
          </div>
          <h3 className="ht-empty-state__title">No observances match this filter</h3>
          <p className="ht-empty-state__desc">
            Try selecting All Months or All Categories to inspect the full annual schedule.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {MONTH_NAMES.map((monthLabel, index) => {
            const mNum = index + 1;
            if (month > 0 && month !== mNum) return null;
            const monthEvents = eventsByMonth.get(mNum) ?? [];
            return (
              <section key={monthLabel} className="ht-card flex flex-col">
                <header className="ht-card__header py-3">
                  <div>
                    <h3 className="ht-card__title">
                      {monthLabel} {year}
                    </h3>
                    <p className="ht-card__subtitle">
                      {monthEvents.length} {monthEvents.length === 1 ? 'observance' : 'observances'}
                    </p>
                  </div>
                  <CalendarIcon size={16} className="text-[var(--ht-accent)]" aria-hidden="true" />
                </header>
                <div className="p-4 space-y-2.5 flex-1">
                  {monthEvents.length === 0 ? (
                    <p className="text-xs text-[var(--ht-text-subtle)]">
                      No scheduled holidays or seasonal campaigns this month.
                    </p>
                  ) : (
                    monthEvents.map((ev) => {
                      const needsLunarVerification = Boolean(ev.metadata?.verificationRequired);
                      const verifiedYear = ev.metadata?.verifiedForYear;
                      const isPreviewing = activePreviewDate === ev.startDate;
                      return (
                        <div
                          key={ev.id}
                          className={`rounded-xl border p-3 space-y-2 transition-colors ${
                            isPreviewing
                              ? 'border-[var(--ht-accent)] bg-[var(--ht-info-soft)]'
                              : 'border-[var(--ht-border)] bg-[var(--ht-surface-muted)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[var(--ht-text)] truncate">
                                {ev.title}
                              </div>
                              <div className="text-[11px] font-mono text-[var(--ht-text-muted)]">
                                {ev.startDate}
                                {ev.endDate !== ev.startDate ? ` → ${ev.endDate}` : ''}
                              </div>
                            </div>
                            <span className={STATUS_BADGE_CLASS[ev.status] ?? 'ht-badge ht-badge--neutral'}>
                              {ev.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="ht-badge ht-badge--neutral">{ev.category}</span>
                            <span className="ht-badge ht-badge--info">Priority {ev.priority}</span>
                            {ev.theme?.logoOverlay && ev.theme.logoOverlay !== 'NONE' && (
                              <span className="ht-badge ht-badge--warning">
                                <Sparkles size={10} aria-hidden="true" />
                                {ev.theme.logoOverlay}
                              </span>
                            )}
                            {needsLunarVerification && (
                              <span
                                className={
                                  verifiedYear === year
                                    ? 'ht-badge ht-badge--success'
                                    : 'ht-badge ht-badge--warning'
                                }
                              >
                                <MoonStar size={10} aria-hidden="true" />
                                {verifiedYear === year
                                  ? `Lunar Verified (${year})`
                                  : 'Lunar Verification Required'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] text-[var(--ht-text-subtle)] truncate max-w-[180px]">
                              {ev.metadata?.badgeLabel || ev.dateRule}
                            </span>
                            <button
                              type="button"
                              onClick={() => handlePreviewDate(ev.startDate)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] hover:bg-[var(--ht-surface-subtle)] px-2.5 py-1 text-[11px] font-bold text-[var(--ht-text)]"
                            >
                              <Eye size={11} aria-hidden="true" />
                              <span>{isPreviewing ? 'Previewing' : 'Preview Date'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="ht-table-wrap">
          <table className="ht-table">
            <thead>
              <tr>
                <th className="ht-align-left">Event</th>
                <th className="ht-align-left">Category</th>
                <th className="ht-align-left">Window ({year})</th>
                <th className="ht-align-left">Rule &amp; Verification</th>
                <th className="ht-align-left">Status</th>
                <th className="ht-align-right">Preview</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => {
                const needsLunarVerification = Boolean(ev.metadata?.verificationRequired);
                const verifiedYear = ev.metadata?.verifiedForYear;
                return (
                  <tr key={ev.id}>
                    <td>
                      <div className="font-bold text-xs text-[var(--ht-text)]">{ev.title}</div>
                      <div className="text-[11px] text-[var(--ht-text-muted)]">
                        {ev.metadata?.tagline || ev.slug}
                      </div>
                    </td>
                    <td>
                      <span className="ht-badge ht-badge--neutral">{ev.category}</span>
                    </td>
                    <td className="font-mono text-xs">
                      {ev.startDate}
                      {ev.endDate !== ev.startDate ? ` → ${ev.endDate}` : ''}
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold">{ev.dateRule}</span>
                        {needsLunarVerification && (
                          <span
                            className={
                              verifiedYear === year
                                ? 'ht-badge ht-badge--success'
                                : 'ht-badge ht-badge--warning'
                            }
                          >
                            {verifiedYear === year ? (
                              <>
                                <CheckCircle2 size={11} aria-hidden="true" />
                                Verified {year}
                              </>
                            ) : (
                              'Lunar Check Needed'
                            )}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={STATUS_BADGE_CLASS[ev.status] ?? 'ht-badge ht-badge--neutral'}>
                        {ev.status}
                      </span>
                    </td>
                    <td className="ht-align-right">
                      <button
                        type="button"
                        onClick={() => handlePreviewDate(ev.startDate)}
                        className="ht-button ht-button--sm ht-button--secondary"
                      >
                        <Eye size={12} aria-hidden="true" />
                        <span>Simulate</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default EventCalendarPage;
