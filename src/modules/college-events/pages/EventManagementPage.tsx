import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Eye,
  GraduationCap,
  History,
  MessageSquareHeart,
  Palette,
  Pause,
  Play,
  Plus,
  Quote,
  RefreshCw,
  Rocket,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  collegeEventsApi,
  type CollegeEventDTO,
  type EventAuditLogDTO,
  type EventCategory,
  type EventDateRule,
  type EventPublicationDTO,
  type EventStatus,
} from '../services/events.api';
import { useCollegeEventContext } from '../components/CollegeEventProvider';
import { FestiveLogo } from '../components/FestiveLogo';
import { EventCalendarPage } from './EventCalendarPage';
import { EventThemesPage } from './EventThemesPage';
import { GreetingsManagementPage } from './GreetingsManagementPage';
import { MotivationManagementPage } from './MotivationManagementPage';
import { GraduationAdminDashboard } from '../graduation/GraduationAdminDashboard';

type AdminTab = 'overview' | 'graduation' | 'calendar' | 'themes' | 'greetings' | 'motivation' | 'audit';

const STATUS_BADGE_MAP: Record<EventStatus, string> = {
  ACTIVE: 'ht-badge ht-badge--success',
  SCHEDULED: 'ht-badge ht-badge--info',
  DRAFT: 'ht-badge ht-badge--warning',
  PAUSED: 'ht-badge ht-badge--neutral',
  COMPLETED: 'ht-badge ht-badge--neutral',
  CANCELLED: 'ht-badge ht-badge--danger',
};

const QUICK_SIMULATIONS = [
  { label: 'Christmas (Dec 25)', date: '2026-12-25' },
  { label: 'Jamhuri Day (Dec 12)', date: '2026-12-12' },
  { label: 'Mashujaa Day (Oct 20)', date: '2026-10-20' },
  { label: 'Good Friday (2026)', date: '2026-04-03' },
  { label: 'Graduation Week', date: '2026-11-20' },
];

export function EventManagementPage() {
  const ctx = useCollegeEventContext();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [events, setEvents] = useState<CollegeEventDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<EventAuditLogDTO[]>([]);
  const [publications, setPublications] = useState<EventPublicationDTO[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EventStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewInput, setPreviewInput] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null
  );

  const [draftForm, setDraftForm] = useState({
    title: '',
    slug: '',
    description: '',
    category: 'COLLEGE' as EventCategory,
    dateRule: 'FIXED' as EventDateRule,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    annual: true,
    priority: 75,
    audiences: ['ALL'],
    showOnWebsite: true,
    showOnStudentPortal: true,
    showOnStaffPortal: true,
    showOnMobile: true,
    showWelcome: true,
    showLoadingScreen: false,
  });

  const loadEventsAndLogs = async () => {
    setLoading(true);
    try {
      const [evList, logs, pubs] = await Promise.all([
        collegeEventsApi.listAdminEvents(),
        collegeEventsApi.listAuditLogs().catch(() => []),
        collegeEventsApi.listPublications().catch(() => []),
      ]);
      setEvents(evList);
      setAuditLogs(logs);
      setPublications(pubs);
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load events console.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') {
      setLoading(false);
      return;
    }
    void loadEventsAndLogs();
  }, []);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter !== 'ALL' && ev.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.slug.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q)
      );
    });
  }, [events, search, statusFilter]);

  const kpis = useMemo(() => {
    const activeCount = events.filter((e) => e.status === 'ACTIVE').length;
    const scheduledCount = events.filter((e) => e.status === 'SCHEDULED').length;
    const draftCount = events.filter((e) => e.status === 'DRAFT').length;
    const lunarCheckCount = events.filter((e) => Boolean(e.metadata?.verificationRequired)).length;
    return { activeCount, scheduledCount, draftCount, lunarCheckCount };
  }, [events]);

  const handleLifecycleAction = async (
    id: string,
    action: 'approve' | 'publish' | 'pause' | 'resume' | 'cancel'
  ) => {
    setBusyId(id);
    setFeedback(null);
    try {
      if (action === 'approve') await collegeEventsApi.approveEvent(id);
      if (action === 'publish') await collegeEventsApi.publishEvent(id);
      if (action === 'pause') await collegeEventsApi.pauseEvent(id);
      if (action === 'resume') await collegeEventsApi.resumeEvent(id);
      if (action === 'cancel') await collegeEventsApi.cancelEvent(id);
      await loadEventsAndLogs();
      await ctx?.refreshEvents();
      setFeedback({ tone: 'success', text: `Event ${action} completed.` });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : `Unable to ${action} event.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('__create__');
    setFeedback(null);
    try {
      const normalizedSlug =
        draftForm.slug.trim() ||
        draftForm.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
      await collegeEventsApi.createEvent({
        ...draftForm,
        slug: normalizedSlug,
        status: 'DRAFT',
        priority: Number(draftForm.priority),
      });
      setCreateOpen(false);
      setDraftForm((prev) => ({ ...prev, title: '', slug: '', description: '' }));
      await loadEventsAndLogs();
      setFeedback({ tone: 'success', text: 'New event draft created.' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to create event draft.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSimulateDate = (dateValue: string) => {
    setPreviewInput(dateValue);
    ctx?.setPreviewDate(dateValue || undefined);
  };

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="ht-page-header">
        <div>
          <div className="ht-breadcrumbs">Institutional Identity · Africa/Nairobi</div>
          <h1 className="ht-page-header__title">
            Celebrations, Dynamic Branding &amp; Welcome Suite
          </h1>
          <p className="ht-page-header__desc">
            Schedule national holidays, academic seasons, dynamic logo overlays, bilingual login
            welcome cards, and daily campus inspiration.
          </p>
        </div>

        <div className="ht-page-header__actions">
          <button
            type="button"
            onClick={() => void loadEventsAndLogs()}
            className="ht-button ht-button--sm ht-button--secondary"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen((v) => !v)}
            className="ht-button ht-button--md ht-button--primary"
          >
            <Plus size={15} aria-hidden="true" />
            <span>{createOpen ? 'Close Draft Form' : 'Create Event Draft'}</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="College celebrations sections"
        className="flex flex-wrap gap-2 border-b border-[var(--ht-border)] pb-3"
      >
        {(
          [
            { id: 'overview', label: 'Events & Lifecycle', icon: Sparkles },
            { id: 'graduation', label: 'Graduation & Countdowns', icon: GraduationCap },
            { id: 'calendar', label: 'Observance Calendar', icon: Calendar },
            { id: 'themes', label: 'Themes & Dynamic Logos', icon: Palette },
            { id: 'greetings', label: 'Welcome Greetings', icon: MessageSquareHeart },
            { id: 'motivation', label: 'Daily Motivation', icon: Quote },
            { id: 'audit', label: 'Publications & Audit', icon: History },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`ht-button ht-button--sm ${
                active ? 'ht-button--primary' : 'ht-button--secondary'
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`ht-alert ${feedback.tone === 'success' ? 'ht-alert--success' : 'ht-alert--danger'}`}
          role="status"
        >
          <span className="text-xs font-semibold">{feedback.text}</span>
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-5">
          {/* KPI Grid */}
          <div className="ht-grid">
            <div className="ht-stat-card">
              <div>
                <div className="ht-stat-card__label">Live / Active</div>
                <div className="ht-stat-card__value">{kpis.activeCount}</div>
                <div className="ht-stat-card__hint">Currently active schedules</div>
              </div>
              <div className="ht-stat-card__icon">
                <Rocket size={18} aria-hidden="true" />
              </div>
            </div>

            <div className="ht-stat-card">
              <div>
                <div className="ht-stat-card__label">Scheduled Annual</div>
                <div className="ht-stat-card__value">{kpis.scheduledCount}</div>
                <div className="ht-stat-card__hint">Auto-triggered observances</div>
              </div>
              <div className="ht-stat-card__icon">
                <Calendar size={18} aria-hidden="true" />
              </div>
            </div>

            <div className="ht-stat-card">
              <div>
                <div className="ht-stat-card__label">Drafts Pending Review</div>
                <div className="ht-stat-card__value">{kpis.draftCount}</div>
                <div className="ht-stat-card__hint">Awaiting approval &amp; publish</div>
              </div>
              <div className="ht-stat-card__icon">
                <CheckCircle2 size={18} aria-hidden="true" />
              </div>
            </div>

            <div className="ht-stat-card">
              <div>
                <div className="ht-stat-card__label">Lunar Dates Tracked</div>
                <div className="ht-stat-card__value">{kpis.lunarCheckCount}</div>
                <div className="ht-stat-card__hint">Annual sighting verification</div>
              </div>
              <div className="ht-stat-card__icon">
                <Sparkles size={18} aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Active Branding & Date Preview Simulator */}
          <div className="ht-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <FestiveLogo variant="website" size="lg" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ht-accent)]">
                    Active Campus Experience {previewInput ? `(Simulating ${previewInput})` : '(Live Nairobi Time)'}
                  </div>
                  <h2 className="text-base font-extrabold text-[var(--ht-text)]">
                    {ctx?.primaryEvent?.title ?? 'Standard HIGHTECH Academic Branding'}
                  </h2>
                  <p className="text-xs text-[var(--ht-text-muted)]">
                    {ctx?.primaryEvent?.metadata?.tagline ||
                      'Institutional colours and welcome card active across portals.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  aria-label="Simulate preview date"
                  value={previewInput}
                  onChange={(e) => handleSimulateDate(e.target.value)}
                  className="ht-input w-auto"
                />
                {previewInput && (
                  <button
                    type="button"
                    onClick={() => handleSimulateDate('')}
                    className="ht-button ht-button--sm ht-button--secondary"
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>Reset Live</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ht-border)]">
              <span className="text-[11px] font-bold text-[var(--ht-text-subtle)] flex items-center gap-1">
                <Eye size={12} aria-hidden="true" />
                Simulate Seasonal Look:
              </span>
              {QUICK_SIMULATIONS.map((sim) => (
                <button
                  key={sim.date}
                  type="button"
                  onClick={() => handleSimulateDate(sim.date)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    previewInput === sim.date
                      ? 'border-[var(--ht-accent)] bg-[var(--ht-info-soft)] text-[var(--ht-text)]'
                      : 'border-[var(--ht-border)] bg-[var(--ht-surface-muted)] text-[var(--ht-text-muted)] hover:bg-[var(--ht-surface-subtle)]'
                  }`}
                >
                  {sim.label}
                </button>
              ))}
            </div>
          </div>

          {/* Create Event Draft Panel */}
          {createOpen && (
            <form onSubmit={(e) => void handleCreateDraft(e)} className="ht-card p-5 space-y-4">
              <h3 className="ht-card__title">Create New Celebration or Academic Event Draft</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div className="ht-field">
                  <label className="ht-field__label" htmlFor="draft-title">
                    Event Title
                  </label>
                  <input
                    id="draft-title"
                    type="text"
                    required
                    minLength={3}
                    placeholder="HIGHTECH Innovation Week"
                    value={draftForm.title}
                    onChange={(e) =>
                      setDraftForm((p) => ({
                        ...p,
                        title: e.target.value,
                        slug: e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-|-$/g, ''),
                      }))
                    }
                    className="ht-input"
                  />
                </div>

                <div className="ht-field">
                  <label className="ht-field__label" htmlFor="draft-slug">
                    URL Slug
                  </label>
                  <input
                    id="draft-slug"
                    type="text"
                    required
                    pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                    value={draftForm.slug}
                    onChange={(e) => setDraftForm((p) => ({ ...p, slug: e.target.value }))}
                    className="ht-input font-mono"
                  />
                </div>

                <div className="ht-field">
                  <label className="ht-field__label" htmlFor="draft-category">
                    Category
                  </label>
                  <select
                    id="draft-category"
                    value={draftForm.category}
                    onChange={(e) =>
                      setDraftForm((p) => ({ ...p, category: e.target.value as EventCategory }))
                    }
                    className="ht-input"
                  >
                    {(
                      [
                        'COLLEGE',
                        'ACADEMIC',
                        'NATIONAL',
                        'INTERNATIONAL',
                        'RELIGIOUS',
                        'CULTURAL',
                        'SPORTS',
                        'AWARENESS',
                        'SEASONAL',
                      ] as const
                    ).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ht-field">
                  <label className="ht-field__label" htmlFor="draft-start">
                    Start Date
                  </label>
                  <input
                    id="draft-start"
                    type="date"
                    required
                    value={draftForm.startDate}
                    onChange={(e) => setDraftForm((p) => ({ ...p, startDate: e.target.value }))}
                    className="ht-input"
                  />
                </div>

                <div className="ht-field">
                  <label className="ht-field__label" htmlFor="draft-end">
                    End Date
                  </label>
                  <input
                    id="draft-end"
                    type="date"
                    required
                    value={draftForm.endDate}
                    onChange={(e) => setDraftForm((p) => ({ ...p, endDate: e.target.value }))}
                    className="ht-input"
                  />
                </div>

                <div className="ht-field">
                  <label className="ht-field__label" htmlFor="draft-priority">
                    Priority (0-100)
                  </label>
                  <input
                    id="draft-priority"
                    type="number"
                    min={0}
                    max={100}
                    value={draftForm.priority}
                    onChange={(e) =>
                      setDraftForm((p) => ({ ...p, priority: Number(e.target.value) }))
                    }
                    className="ht-input"
                  />
                </div>
              </div>

              <div className="ht-field">
                <label className="ht-field__label" htmlFor="draft-desc">
                  Description / Celebration Tagline
                </label>
                <textarea
                  id="draft-desc"
                  rows={2}
                  value={draftForm.description}
                  onChange={(e) => setDraftForm((p) => ({ ...p, description: e.target.value }))}
                  className="ht-input"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  {(
                    [
                      { key: 'annual', label: 'Repeats Annually' },
                      { key: 'showOnWebsite', label: 'Website' },
                      { key: 'showOnStudentPortal', label: 'Student Portal' },
                      { key: 'showOnStaffPortal', label: 'Staff Portal' },
                      { key: 'showWelcome', label: 'Login Welcome' },
                      { key: 'showLoadingScreen', label: 'Festive Loader' },
                    ] as const
                  ).map((opt) => (
                    <label key={opt.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftForm[opt.key]}
                        onChange={(e) =>
                          setDraftForm((p) => ({ ...p, [opt.key]: e.target.checked }))
                        }
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={busyId === '__create__'}
                  className="ht-button ht-button--md ht-button--primary"
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{busyId === '__create__' ? 'Creating...' : 'Save Draft Event'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Lifecycle Filter + Table */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events by title, slug, or category..."
                aria-label="Search college celebration events"
                className="ht-input max-w-sm"
              />
              <select
                aria-label="Filter events by lifecycle status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | EventStatus)}
                className="ht-input w-auto min-w-[155px]"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="DRAFT">DRAFT</option>
                <option value="PAUSED">PAUSED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>

            <div className="ht-table-wrap">
              <table className="ht-table">
                <thead>
                  <tr>
                    <th className="ht-align-left">Event</th>
                    <th className="ht-align-left">Window</th>
                    <th className="ht-align-left">Surfaces</th>
                    <th className="ht-align-left">Priority</th>
                    <th className="ht-align-left">Status</th>
                    <th className="ht-align-right">Lifecycle Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="text-center text-xs text-[var(--ht-text-muted)] py-6">
                        Loading college events catalogue...
                      </td>
                    </tr>
                  ) : filteredEvents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-xs text-[var(--ht-text-muted)] py-6">
                        No celebration events match your current search.
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.map((ev) => {
                      const isBusy = busyId === ev.id;
                      return (
                        <tr key={ev.id}>
                          <td>
                            <div className="font-bold text-xs text-[var(--ht-text)]">{ev.title}</div>
                            <div className="text-[11px] text-[var(--ht-text-subtle)]">
                              {ev.category} · {ev.theme?.logoOverlay ?? 'NONE'}
                            </div>
                          </td>
                          <td className="font-mono text-xs">
                            {ev.startDate} → {ev.endDate}
                          </td>
                          <td className="text-[11px] text-[var(--ht-text-muted)]">
                            {[
                              ev.showOnWebsite && 'Web',
                              ev.showOnStudentPortal && 'Student',
                              ev.showOnStaffPortal && 'Staff',
                              ev.showOnMobile && 'PWA',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </td>
                          <td className="font-mono font-bold text-xs">{ev.priority}</td>
                          <td>
                            <span className={STATUS_BADGE_MAP[ev.status] ?? 'ht-badge ht-badge--neutral'}>
                              {ev.status}
                            </span>
                          </td>
                          <td className="ht-align-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              {ev.status === 'DRAFT' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleLifecycleAction(ev.id, 'approve')}
                                  className="ht-button ht-button--sm ht-button--secondary"
                                >
                                  <CheckCircle2 size={12} aria-hidden="true" />
                                  <span>Approve</span>
                                </button>
                              )}
                              {(ev.status === 'DRAFT' || ev.status === 'SCHEDULED') && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleLifecycleAction(ev.id, 'publish')}
                                  className="ht-button ht-button--sm ht-button--success"
                                >
                                  <Rocket size={12} aria-hidden="true" />
                                  <span>Publish</span>
                                </button>
                              )}
                              {(ev.status === 'ACTIVE' || ev.status === 'SCHEDULED') && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleLifecycleAction(ev.id, 'pause')}
                                  className="ht-button ht-button--sm ht-button--secondary"
                                >
                                  <Pause size={12} aria-hidden="true" />
                                  <span>Pause</span>
                                </button>
                              )}
                              {ev.status === 'PAUSED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleLifecycleAction(ev.id, 'resume')}
                                  className="ht-button ht-button--sm ht-button--primary"
                                >
                                  <Play size={12} aria-hidden="true" />
                                  <span>Resume</span>
                                </button>
                              )}
                              {ev.status !== 'CANCELLED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleLifecycleAction(ev.id, 'cancel')}
                                  aria-label={`Cancel ${ev.title}`}
                                  className="ht-button ht-button--sm ht-button--danger"
                                >
                                  <Trash2 size={12} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'graduation' && <GraduationAdminDashboard />}
      {tab === 'calendar' && <EventCalendarPage embedded />}
      {tab === 'themes' && <EventThemesPage embedded />}
      {tab === 'greetings' && <GreetingsManagementPage embedded />}
      {tab === 'motivation' && <MotivationManagementPage embedded />}

      {tab === 'audit' && (
        <div className="ht-grid--2">
          <section className="ht-card p-5 space-y-3">
            <h3 className="ht-card__title">Event Publication Transitions</h3>
            {publications.length === 0 ? (
              <p className="text-xs text-[var(--ht-text-muted)]">No lifecycle transitions logged yet.</p>
            ) : (
              <div className="space-y-2">
                {publications.slice(0, 20).map((pub) => (
                  <div
                    key={pub.id}
                    className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] p-3 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[var(--ht-text)]">
                        {pub.action} ({pub.previousStatus ?? '—'} → {pub.newStatus ?? '—'})
                      </div>
                      <div className="text-[11px] font-mono text-[var(--ht-text-subtle)]">
                        Event {pub.eventId} · By {pub.actorUid ?? 'system'}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--ht-text-muted)]">
                      {pub.createdAt.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="ht-card p-5 space-y-3">
            <h3 className="ht-card__title">Governance Audit Trail</h3>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[var(--ht-text-muted)]">No audit events recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {auditLogs.slice(0, 20).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] p-3 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[var(--ht-text)]">{log.action}</div>
                      <div className="text-[11px] font-mono text-[var(--ht-text-subtle)]">
                        {log.resourceType} {log.resourceId ?? ''} · Actor {log.actorUid ?? 'system'}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--ht-text-muted)]">
                      {log.createdAt.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default EventManagementPage;
