import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  ListOrdered,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  COUNTDOWN_CATEGORY_LABELS,
  VALID_COUNTDOWN_CATEGORIES,
  type CollegeCountdown,
  type CountdownCategory,
} from '../countdown/countdown.types';
import { formatNairobiDateTime } from '../countdown/countdown.engine';
import { LiveCountdown } from '../countdown/LiveCountdown';
import { graduationApi } from './graduation.api';
import { evaluateClearanceSummary } from './graduation.clearance';
import {
  REQUIRED_CLEARANCE_DEPARTMENTS,
  type GraduateEligibility,
  type GraduationClearanceDepartment,
  type GraduationClearanceStatus,
  type GraduationDashboardSummary,
  type GraduationEvent,
  type GraduationRegistration,
  type GraduationStatus,
} from './graduation.types';

type AdminSection = 'overview' | 'eligibility' | 'registrations' | 'programme' | 'countdowns';

const STATUS_TONE: Record<string, string> = {
  DRAFT: 'text-amber-800 dark:text-amber-300',
  PUBLISHED: 'text-sky-800 dark:text-sky-300',
  REGISTRATION_OPEN: 'text-emerald-700 dark:text-emerald-300',
  REGISTRATION_CLOSED: 'text-slate-700 dark:text-slate-300',
  IN_PROGRESS: 'text-emerald-700 dark:text-emerald-300',
  COMPLETED: 'text-slate-600 dark:text-slate-400',
  CANCELLED: 'text-red-700 dark:text-red-300',
  ELIGIBLE: 'text-sky-800 dark:text-sky-300',
  APPROVED: 'text-emerald-700 dark:text-emerald-300',
  CONDITIONALLY_ELIGIBLE: 'text-amber-800 dark:text-amber-300',
  PENDING_REVIEW: 'text-slate-600 dark:text-slate-300',
  NOT_ELIGIBLE: 'text-red-700 dark:text-red-300',
  SUBMITTED: 'text-sky-800 dark:text-sky-300',
  UNDER_REVIEW: 'text-amber-800 dark:text-amber-300',
  REJECTED: 'text-red-700 dark:text-red-300',
  CLEARED: 'text-emerald-700 dark:text-emerald-300',
  WAIVED: 'text-indigo-700 dark:text-indigo-300',
  PENDING: 'text-slate-600 dark:text-slate-300',
  NOT_CLEARED: 'text-red-700 dark:text-red-300',
};

function labelOf(status: string): string {
  return status.replace(/_/g, ' ');
}

export function GraduationAdminDashboard() {
  const [section, setSection] = useState<AdminSection>('overview');
  const [events, setEvents] = useState<GraduationEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [dashboard, setDashboard] = useState<GraduationDashboardSummary | null>(null);
  const [eligibility, setEligibility] = useState<GraduateEligibility[]>([]);
  const [registrations, setRegistrations] = useState<GraduationRegistration[]>([]);
  const [countdowns, setCountdowns] = useState<CollegeCountdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [showEventForm, setShowEventForm] = useState(false);
  const [eventForm, setEventForm] = useState({
    title: '',
    academicYear: '2026/2027',
    venue: '',
    ceremonyDate: '',
    registrationOpeningDate: '',
    registrationClosingDate: '',
    maximumGuests: 2,
    description: '',
    status: 'DRAFT' as GraduationStatus,
  });

  const [eligForm, setEligForm] = useState({
    studentId: '',
    studentName: '',
    programmeId: '',
    programmeName: '',
    completedUnits: 0,
    requiredUnits: 0,
    outstandingAssessments: 0,
    outstandingExaminations: 0,
    finalResultsApproved: false,
    programmeCompletionConfirmed: false,
    awardClassification: '',
    reviewNotes: '',
  });

  const [progForm, setProgForm] = useState({
    sortOrder: 1,
    timeLabel: '09:00 AM',
    title: '',
    speakerOrLead: '',
    itemType: 'CEREMONY',
    notes: '',
  });

  const [cdForm, setCdForm] = useState({
    title: '',
    description: '',
    category: 'GRADUATION' as CountdownCategory,
    targetDate: '',
    location: '',
    priority: 80,
    registrationUrl: '',
    isPublished: true,
    isFeatured: false,
    showOnWebsite: true,
    showOnPortal: true,
  });

  const [clearanceNote, setClearanceNote] = useState<Record<string, string>>({});
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  const flash = (tone: 'ok' | 'err', text: string) => {
    setNotice({ tone, text });
  };

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [evList, cdList] = await Promise.all([
        graduationApi.listEvents(),
        graduationApi.listAdminCountdowns().catch(() => []),
      ]);
      setEvents(evList);
      setCountdowns(cdList);
      setSelectedEventId((prev) => {
        if (prev && evList.some((e) => e.id === prev)) return prev;
        return evList[0]?.id ?? '';
      });
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to load graduation workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEventDetails = useCallback(async (eventId: string) => {
    if (!eventId) {
      setDashboard(null);
      setEligibility([]);
      setRegistrations([]);
      return;
    }
    try {
      const [dash, elig, regs] = await Promise.all([
        graduationApi.getDashboard(eventId),
        graduationApi.listEligibility(eventId).catch(() => []),
        graduationApi.listRegistrations(eventId).catch(() => []),
      ]);
      setDashboard(dash);
      setEligibility(elig);
      setRegistrations(regs);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to load ceremony records.');
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setLoading(false);
      return;
    }
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    void loadEventDetails(selectedEventId);
  }, [selectedEventId, loadEventDetails]);

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null;

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('create-event');
    setNotice(null);
    try {
      const created = await graduationApi.createEvent({
        ...eventForm,
        ceremonyDate: eventForm.ceremonyDate || undefined,
        registrationOpeningDate: eventForm.registrationOpeningDate || null,
        registrationClosingDate: eventForm.registrationClosingDate || null,
      });
      setEvents((prev) => [created, ...prev]);
      setSelectedEventId(created.id);
      setShowEventForm(false);
      setEventForm({
        title: '',
        academicYear: '2026/2027',
        venue: '',
        ceremonyDate: '',
        registrationOpeningDate: '',
        registrationClosingDate: '',
        maximumGuests: 2,
        description: '',
        status: 'DRAFT',
      });
      flash('ok', `Graduation ceremony "${created.title}" created.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to create ceremony.');
    } finally {
      setBusy(null);
    }
  };

  const handleUpdateEventStatus = async (status: GraduationStatus) => {
    if (!selectedEvent) return;
    setBusy(`status-${status}`);
    setNotice(null);
    try {
      const updated = await graduationApi.updateEvent(selectedEvent.id, { status });
      setEvents((prev) => prev.map((ev) => (ev.id === updated.id ? updated : ev)));
      await loadEventDetails(updated.id);
      flash('ok', `Ceremony status updated to ${labelOf(updated.status)}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusy(null);
    }
  };

  const handleEvaluateEligibility = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    setBusy('eval-elig');
    setNotice(null);
    try {
      const saved = await graduationApi.evaluateEligibility(selectedEvent.id, eligForm);
      setEligForm({
        studentId: '',
        studentName: '',
        programmeId: '',
        programmeName: '',
        completedUnits: 0,
        requiredUnits: 0,
        outstandingAssessments: 0,
        outstandingExaminations: 0,
        finalResultsApproved: false,
        programmeCompletionConfirmed: false,
        awardClassification: '',
        reviewNotes: '',
      });
      await loadEventDetails(selectedEvent.id);
      flash('ok', `Evaluated ${saved.studentName || saved.studentId}: ${labelOf(saved.status)}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to evaluate eligibility.');
    } finally {
      setBusy(null);
    }
  };

  const handleApproveEligibility = async (id: string) => {
    if (!selectedEvent) return;
    setBusy(`approve-elig-${id}`);
    setNotice(null);
    try {
      await graduationApi.approveEligibility(selectedEvent.id, id);
      await loadEventDetails(selectedEvent.id);
      flash('ok', 'Graduate eligibility approved and student notified.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to approve eligibility.');
    } finally {
      setBusy(null);
    }
  };

  const handleClearanceChange = async (
    registrationId: string,
    department: GraduationClearanceDepartment,
    status: GraduationClearanceStatus
  ) => {
    if (!selectedEvent) return;
    const noteKey = `${registrationId}:${department}`;
    setBusy(`clr-${noteKey}`);
    setNotice(null);
    try {
      await graduationApi.updateClearance(registrationId, department, {
        status,
        remarks: clearanceNote[noteKey] || undefined,
      });
      await loadEventDetails(selectedEvent.id);
      flash('ok', `${department} clearance updated to ${labelOf(status)}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to update clearance.');
    } finally {
      setBusy(null);
    }
  };

  const handleReviewRegistration = async (
    registrationId: string,
    status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'
  ) => {
    if (!selectedEvent) return;
    setBusy(`rev-${registrationId}`);
    setNotice(null);
    try {
      await graduationApi.reviewRegistration(registrationId, {
        status,
        seatNumber: seatInputs[registrationId] || undefined,
      });
      await loadEventDetails(selectedEvent.id);
      flash('ok', `Registration marked ${labelOf(status)}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to update registration.');
    } finally {
      setBusy(null);
    }
  };

  const handleAddProgramme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    setBusy('add-prog');
    setNotice(null);
    try {
      await graduationApi.addProgrammeItem(selectedEvent.id, progForm);
      setProgForm((p) => ({ ...p, sortOrder: p.sortOrder + 1, title: '', speakerOrLead: '', notes: '' }));
      await loadBase();
      flash('ok', 'Programme item added.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to add programme item.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteProgramme = async (itemId: string) => {
    if (!selectedEvent) return;
    setBusy(`del-prog-${itemId}`);
    try {
      await graduationApi.deleteProgrammeItem(selectedEvent.id, itemId);
      await loadBase();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to remove programme item.');
    } finally {
      setBusy(null);
    }
  };

  const handleCreateCountdown = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('create-cd');
    setNotice(null);
    try {
      const created = await graduationApi.createCountdown(cdForm);
      setCountdowns((prev) => [created, ...prev]);
      setCdForm({
        title: '',
        description: '',
        category: 'CUSTOM',
        targetDate: '',
        location: '',
        priority: 60,
        registrationUrl: '',
        isPublished: true,
        isFeatured: false,
        showOnWebsite: true,
        showOnPortal: true,
      });
      flash('ok', `Countdown "${created.title}" saved.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to create countdown.');
    } finally {
      setBusy(null);
    }
  };

  const handleToggleCountdown = async (cd: CollegeCountdown, field: 'isPublished' | 'isFeatured') => {
    setBusy(`cd-${cd.id}`);
    try {
      const updated = await graduationApi.updateCountdown(cd.id, { [field]: !cd[field] });
      setCountdowns((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to update countdown.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteCountdown = async (id: string) => {
    setBusy(`del-cd-${id}`);
    try {
      await graduationApi.deleteCountdown(id);
      setCountdowns((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to delete countdown.');
    } finally {
      setBusy(null);
    }
  };

  const tabs: Array<{ id: AdminSection; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Ceremony Overview', icon: <GraduationCap size={14} /> },
    { id: 'eligibility', label: 'Eligibility', icon: <UserCheck size={14} /> },
    { id: 'registrations', label: 'Registrations & Clearance', icon: <ClipboardCheck size={14} /> },
    { id: 'programme', label: 'Order of Ceremony', icon: <ListOrdered size={14} /> },
    { id: 'countdowns', label: 'Live Countdowns', icon: <CalendarClock size={14} /> },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--ht-border)] pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#1769AA] dark:text-sky-300">
            HIGHTECH COLLEGE Registry · Academic Congregation
          </p>
          <h2 className="text-2xl font-black tracking-tight text-[var(--ht-text)]">
            Graduation &amp; Live Countdown Administration
          </h2>
          <p className="text-xs text-[var(--ht-text-muted)]">
            Countdowns are informational only. Eligibility approval and departmental clearances govern graduation participation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadBase()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] px-3 py-2 text-xs font-bold text-[var(--ht-text)] hover:bg-[var(--ht-surface-muted)] cursor-pointer"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowEventForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] hover:bg-[#173d6b] px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer"
          >
            <Plus size={14} aria-hidden="true" />
            <span>{showEventForm ? 'Close Form' : 'New Graduation Ceremony'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role={notice.tone === 'err' ? 'alert' : 'status'}
          className={
            notice.tone === 'err'
              ? 'rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-semibold text-red-800 dark:text-red-200'
              : 'rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200'
          }
        >
          {notice.text}
        </div>
      )}

      {/* New Graduation Ceremony Form */}
      {showEventForm && (
        <form
          onSubmit={handleCreateEvent}
          className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4"
        >
          <h3 className="text-sm font-extrabold text-[var(--ht-text)]">Create Graduation Ceremony</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Ceremony Title *</span>
              <input
                required
                value={eventForm.title}
                onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                placeholder="15th Annual Graduation Ceremony"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Academic Year *</span>
              <input
                required
                value={eventForm.academicYear}
                onChange={(e) => setEventForm({ ...eventForm, academicYear: e.target.value })}
                placeholder="2026/2027"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Venue *</span>
              <input
                required
                value={eventForm.venue}
                onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                placeholder="Main Campus Convocation Pavilion"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Ceremony Date &amp; Time (EAT) *</span>
              <input
                type="datetime-local"
                required
                value={eventForm.ceremonyDate}
                onChange={(e) => setEventForm({ ...eventForm, ceremonyDate: e.target.value })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Registration Opens</span>
              <input
                type="datetime-local"
                value={eventForm.registrationOpeningDate}
                onChange={(e) => setEventForm({ ...eventForm, registrationOpeningDate: e.target.value })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Registration Closes</span>
              <input
                type="datetime-local"
                value={eventForm.registrationClosingDate}
                onChange={(e) => setEventForm({ ...eventForm, registrationClosingDate: e.target.value })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Maximum Guests per Graduand</span>
              <input
                type="number"
                min={0}
                max={20}
                value={eventForm.maximumGuests}
                onChange={(e) => setEventForm({ ...eventForm, maximumGuests: Number(e.target.value) })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-bold text-[var(--ht-text-muted)]">Description</span>
              <input
                value={eventForm.description}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                placeholder="Official ceremony details and cohorts"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEventForm(false)}
              className="rounded-lg border border-[var(--ht-border)] px-4 py-2 text-xs font-bold text-[var(--ht-text-muted)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy === 'create-event'}
              className="rounded-lg bg-[#1769AA] hover:bg-[#12568e] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer"
            >
              {busy === 'create-event' ? 'Saving...' : 'Save Ceremony Draft'}
            </button>
          </div>
        </form>
      )}

      {/* Event Selector & Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--ht-border)]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={
                section === t.id
                  ? 'inline-flex items-center gap-1.5 border-b-2 border-[#102D50] dark:border-[#E8B44A] px-3 py-2.5 text-xs font-extrabold text-[var(--ht-text)] cursor-pointer'
                  : 'inline-flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2.5 text-xs font-semibold text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] cursor-pointer'
              }
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {section !== 'countdowns' && events.length > 0 && (
          <label className="inline-flex items-center gap-2 text-xs">
            <span className="font-bold text-[var(--ht-text-muted)]">Active Ceremony:</span>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ht-text)]"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.academicYear}) — {labelOf(ev.status)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Section: Overview */}
      {section === 'overview' && (
        loading ? (
          <p className="text-xs text-[var(--ht-text-muted)] py-6">Loading graduation records...</p>
        ) : !selectedEvent ? (
          <div className="rounded-xl border border-dashed border-[var(--ht-border-strong)] bg-[var(--ht-surface)] p-10 text-center space-y-2">
            <GraduationCap size={28} className="mx-auto text-[var(--ht-text-subtle)]" aria-hidden="true" />
            <p className="text-sm font-extrabold text-[var(--ht-text)]">No graduation ceremony configured yet</p>
            <p className="text-xs text-[var(--ht-text-muted)]">
              Create your first ceremony record to publish the live countdown, evaluate eligibility, and track clearances.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Lifecycle bar & countdown */}
            <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-2">
                <p className={`text-[11px] font-extrabold uppercase tracking-wider ${STATUS_TONE[selectedEvent.status] ?? ''}`}>
                  {labelOf(selectedEvent.status)} · {selectedEvent.academicYear}
                </p>
                <h3 className="text-xl font-black text-[var(--ht-text)]">{selectedEvent.title}</h3>
                <p className="text-xs text-[var(--ht-text-muted)]">
                  {formatNairobiDateTime(selectedEvent.ceremonyDate, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {selectedEvent.venue} · Max {selectedEvent.maximumGuests} guests
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  {selectedEvent.status === 'DRAFT' && (
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => void handleUpdateEventStatus('PUBLISHED')}
                      className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Publish Ceremony
                    </button>
                  )}
                  {(selectedEvent.status === 'DRAFT' ||
                    selectedEvent.status === 'PUBLISHED' ||
                    selectedEvent.status === 'REGISTRATION_CLOSED') && (
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => void handleUpdateEventStatus('REGISTRATION_OPEN')}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Open Registration
                    </button>
                  )}
                  {selectedEvent.status === 'REGISTRATION_OPEN' && (
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => void handleUpdateEventStatus('REGISTRATION_CLOSED')}
                      className="rounded-lg border border-[var(--ht-border)] px-3 py-1.5 text-xs font-bold text-[var(--ht-text)] cursor-pointer"
                    >
                      Close Registration
                    </button>
                  )}
                  {(selectedEvent.status === 'REGISTRATION_OPEN' ||
                    selectedEvent.status === 'REGISTRATION_CLOSED') && (
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => void handleUpdateEventStatus('IN_PROGRESS')}
                      className="rounded-lg bg-[#102D50] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Mark In Progress
                    </button>
                  )}
                  {selectedEvent.status === 'IN_PROGRESS' && (
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => void handleUpdateEventStatus('COMPLETED')}
                      className="rounded-lg bg-[#102D50] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Complete Ceremony
                    </button>
                  )}
                </div>
              </div>
              <div className="lg:col-span-5">
                <LiveCountdown
                  targetDate={selectedEvent.ceremonyDate}
                  variant="light"
                  showTimezone
                />
              </div>
            </div>

            {/* Real DB KPIs */}
            {dashboard && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: 'Eligible / Approved Students',
                      value: dashboard.eligibleStudentsCount,
                      sub: `${dashboard.approvedEligibilityCount} formally approved`,
                    },
                    {
                      label: 'Registered Graduands',
                      value: dashboard.registeredStudentsCount,
                      sub: `${dashboard.approvedRegistrationsCount} registrar-approved`,
                    },
                    {
                      label: 'Fully Cleared',
                      value: dashboard.fullyClearedCount,
                      sub: 'All 4 departments cleared/waived',
                    },
                    {
                      label: 'Pending / Blocked Clearance',
                      value: dashboard.pendingClearanceCount + dashboard.notClearedCount,
                      sub: `${dashboard.notClearedCount} flagged not cleared`,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-4 space-y-1"
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ht-text-subtle)]">
                        {kpi.label}
                      </p>
                      <p className="text-3xl font-black tabular-nums text-[var(--ht-text)]">
                        {kpi.value}
                      </p>
                      <p className="text-xs text-[var(--ht-text-muted)]">{kpi.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Departmental Clearance Progress */}
                <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4">
                  <h4 className="text-sm font-extrabold text-[var(--ht-text)]">
                    Departmental Clearance Progress
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {dashboard.departmentProgress.map((dept) => (
                      <div key={dept.department} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[var(--ht-text)]">
                            {labelOf(dept.department)}
                          </span>
                          <span className="tabular-nums text-[var(--ht-text-muted)]">
                            {dept.cleared + dept.waived}/{dept.total} ({dept.percentage}%) ·{' '}
                            {dept.pending} pending · {dept.notCleared} blocked
                          </span>
                        </div>
                        <progress
                          value={dept.cleared + dept.waived}
                          max={Math.max(1, dept.total)}
                          className={
                            dept.total > 0 && dept.percentage === 100
                              ? 'grad-progress grad-progress--complete'
                              : 'grad-progress'
                          }
                          aria-label={`${dept.department} clearance progress`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )
      )}

      {/* Section: Eligibility */}
      {section === 'eligibility' && selectedEvent && (
        <div className="space-y-5">
          <form
            onSubmit={handleEvaluateEligibility}
            className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4"
          >
            <h3 className="text-sm font-extrabold text-[var(--ht-text)]">
              Evaluate Student Academic Eligibility
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Student UID *</span>
                <input
                  required
                  value={eligForm.studentId}
                  onChange={(e) => setEligForm({ ...eligForm, studentId: e.target.value })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Student Full Name</span>
                <input
                  value={eligForm.studentName}
                  onChange={(e) => setEligForm({ ...eligForm, studentName: e.target.value })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Programme ID *</span>
                <input
                  required
                  value={eligForm.programmeId}
                  onChange={(e) => setEligForm({ ...eligForm, programmeId: e.target.value })}
                  placeholder="DIP-ICT"
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Programme Name</span>
                <input
                  value={eligForm.programmeName}
                  onChange={(e) => setEligForm({ ...eligForm, programmeName: e.target.value })}
                  placeholder="Diploma in ICT"
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Completed Units</span>
                <input
                  type="number"
                  min={0}
                  value={eligForm.completedUnits}
                  onChange={(e) => setEligForm({ ...eligForm, completedUnits: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Required Units</span>
                <input
                  type="number"
                  min={0}
                  value={eligForm.requiredUnits}
                  onChange={(e) => setEligForm({ ...eligForm, requiredUnits: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Outstanding Assessments</span>
                <input
                  type="number"
                  min={0}
                  value={eligForm.outstandingAssessments}
                  onChange={(e) => setEligForm({ ...eligForm, outstandingAssessments: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Outstanding Exams</span>
                <input
                  type="number"
                  min={0}
                  value={eligForm.outstandingExaminations}
                  onChange={(e) => setEligForm({ ...eligForm, outstandingExaminations: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--ht-text)]">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={eligForm.finalResultsApproved}
                  onChange={(e) => setEligForm({ ...eligForm, finalResultsApproved: e.target.checked })}
                />
                <span>Final results approved by Academic Board</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={eligForm.programmeCompletionConfirmed}
                  onChange={(e) =>
                    setEligForm({ ...eligForm, programmeCompletionConfirmed: e.target.checked })
                  }
                />
                <span>Programme completion confirmed</span>
              </label>
              <button
                type="submit"
                disabled={busy === 'eval-elig'}
                className="ml-auto rounded-lg bg-[#102D50] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                {busy === 'eval-elig' ? 'Evaluating...' : 'Evaluate & Save'}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--ht-border)] bg-[var(--ht-surface-muted)] text-[11px] uppercase tracking-wider text-[var(--ht-text-subtle)]">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Programme</th>
                  <th className="px-4 py-3">Units</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes / Reasons</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ht-border)]">
                {eligibility.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--ht-text-muted)]">
                      No eligibility evaluations recorded for this ceremony yet.
                    </td>
                  </tr>
                ) : (
                  eligibility.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[var(--ht-text)]">{row.studentName || row.studentId}</p>
                        <p className="text-[11px] text-[var(--ht-text-subtle)] font-mono">{row.studentId}</p>
                      </td>
                      <td className="px-4 py-3 text-[var(--ht-text-muted)]">
                        {row.programmeName || row.programmeId}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {row.completedUnits}/{row.requiredUnits}
                      </td>
                      <td className={`px-4 py-3 font-extrabold ${STATUS_TONE[row.status] ?? ''}`}>
                        {labelOf(row.status)}
                      </td>
                      <td className="px-4 py-3 text-[var(--ht-text-muted)] max-w-xs">
                        {row.reasons.length > 0 ? row.reasons.join(' · ') : 'All criteria met'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.status !== 'APPROVED' && row.status !== 'NOT_ELIGIBLE' && (
                          <button
                            type="button"
                            disabled={busy === `approve-elig-${row.id}`}
                            onClick={() => void handleApproveEligibility(row.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                          >
                            <CheckCircle2 size={12} aria-hidden="true" />
                            <span>Approve</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Section: Registrations & Clearances */}
      {section === 'registrations' && selectedEvent && (
        <div className="space-y-4">
          {registrations.length === 0 ? (
            <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-8 text-center text-xs text-[var(--ht-text-muted)]">
              No student registrations have been submitted for this ceremony yet.
            </div>
          ) : (
            registrations.map((reg) => {
              const summary = evaluateClearanceSummary(reg.clearances ?? []);
              const byDept = new Map((reg.clearances ?? []).map((c) => [c.department, c]));
              return (
                <div
                  key={reg.id}
                  className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold text-[var(--ht-text)]">
                        {reg.studentName || reg.studentId}{' '}
                        <span className="font-mono text-xs font-normal text-[var(--ht-text-subtle)]">
                          · {reg.studentId}
                        </span>
                      </p>
                      <p className="text-xs text-[var(--ht-text-muted)]">
                        <span className={`font-bold ${STATUS_TONE[reg.status] ?? ''}`}>
                          {labelOf(reg.status)}
                        </span>{' '}
                        · {reg.attendanceConfirmed ? 'Attending' : 'In Absentia'} · Gown:{' '}
                        {reg.gownSize || 'None'} · Guests: {reg.guestCount} · Clearance:{' '}
                        <span className="tabular-nums font-semibold">
                          {summary.clearedCount + summary.waivedCount}/{summary.totalRequired}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input
                        placeholder="Seat #"
                        value={seatInputs[reg.id] ?? reg.seatNumber ?? ''}
                        onChange={(e) => setSeatInputs({ ...seatInputs, [reg.id]: e.target.value })}
                        className="w-24 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-2.5 py-1.5 text-xs text-[var(--ht-text)]"
                      />
                      <button
                        type="button"
                        disabled={busy === `rev-${reg.id}` || !summary.isFullyCleared}
                        title={summary.isFullyCleared ? 'Approve registration' : 'All 4 departments must be cleared first'}
                        onClick={() => void handleReviewRegistration(reg.id, 'APPROVED')}
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white disabled:opacity-45 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy === `rev-${reg.id}`}
                        onClick={() => void handleReviewRegistration(reg.id, 'REJECTED')}
                        className="rounded-lg border border-red-300 dark:border-red-800 px-3 py-1.5 font-bold text-red-700 dark:text-red-300 cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                    {REQUIRED_CLEARANCE_DEPARTMENTS.map((dept) => {
                      const rec = byDept.get(dept);
                      const status = rec?.status ?? 'PENDING';
                      const noteKey = `${reg.id}:${dept}`;
                      return (
                        <div
                          key={dept}
                          className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-[var(--ht-text)]">
                              {labelOf(dept)}
                            </span>
                            <span className={`text-[10px] font-extrabold ${STATUS_TONE[status] ?? ''}`}>
                              {labelOf(status)}
                            </span>
                          </div>
                          <input
                            placeholder="Remarks / waiver reason"
                            value={clearanceNote[noteKey] ?? rec?.remarks ?? ''}
                            onChange={(e) =>
                              setClearanceNote({ ...clearanceNote, [noteKey]: e.target.value })
                            }
                            className="w-full rounded border border-[var(--ht-border)] bg-[var(--ht-surface)] px-2 py-1 text-[11px] text-[var(--ht-text)]"
                          />
                          <div className="flex flex-wrap gap-1">
                            {(['CLEARED', 'NOT_CLEARED', 'WAIVED'] as const).map((next) => (
                              <button
                                key={next}
                                type="button"
                                disabled={busy === `clr-${noteKey}`}
                                onClick={() => void handleClearanceChange(reg.id, dept, next)}
                                className="rounded border border-[var(--ht-border)] bg-[var(--ht-surface)] hover:bg-[var(--ht-surface-subtle)] px-2 py-1 text-[10px] font-bold text-[var(--ht-text)] cursor-pointer"
                              >
                                {next === 'NOT_CLEARED' ? 'Block' : labelOf(next)}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Section: Order of Ceremony */}
      {section === 'programme' && selectedEvent && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddProgramme}
            className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs items-end"
          >
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Order</span>
              <input
                type="number"
                min={1}
                value={progForm.sortOrder}
                onChange={(e) => setProgForm({ ...progForm, sortOrder: Number(e.target.value) })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Time *</span>
              <input
                required
                value={progForm.timeLabel}
                onChange={(e) => setProgForm({ ...progForm, timeLabel: e.target.value })}
                placeholder="09:00 AM"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-bold text-[var(--ht-text-muted)]">Item Title *</span>
              <input
                required
                value={progForm.title}
                onChange={(e) => setProgForm({ ...progForm, title: e.target.value })}
                placeholder="Academic Procession"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Speaker / Lead</span>
              <input
                value={progForm.speakerOrLead}
                onChange={(e) => setProgForm({ ...progForm, speakerOrLead: e.target.value })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <button
              type="submit"
              disabled={busy === 'add-prog'}
              className="rounded-lg bg-[#102D50] px-4 py-2 font-extrabold text-white cursor-pointer"
            >
              Add Item
            </button>
          </form>

          <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] divide-y divide-[var(--ht-border)]">
            {(selectedEvent.programmeItems ?? []).length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--ht-text-muted)]">
                No programme items added yet.
              </p>
            ) : (
              (selectedEvent.programmeItems ?? []).map((item) => (
                <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-mono font-bold text-[#1769AA] dark:text-sky-300">
                      #{item.sortOrder} · {item.timeLabel} · {item.itemType}
                    </p>
                    <p className="font-extrabold text-[var(--ht-text)] text-sm">{item.title}</p>
                    {item.speakerOrLead && (
                      <p className="text-[var(--ht-text-muted)]">{item.speakerOrLead}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteProgramme(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="rounded-lg border border-[var(--ht-border)] p-2 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Section: Live Countdowns */}
      {section === 'countdowns' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateCountdown}
            className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4"
          >
            <h3 className="text-sm font-extrabold text-[var(--ht-text)]">Create Live Countdown</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Title *</span>
                <input
                  required
                  value={cdForm.title}
                  onChange={(e) => setCdForm({ ...cdForm, title: e.target.value })}
                  placeholder="September Intake Admissions Closing"
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Category</span>
                <select
                  value={cdForm.category}
                  onChange={(e) => setCdForm({ ...cdForm, category: e.target.value as CountdownCategory })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                >
                  {VALID_COUNTDOWN_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {COUNTDOWN_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Target Date &amp; Time (EAT) *</span>
                <input
                  type="datetime-local"
                  required
                  value={cdForm.targetDate}
                  onChange={(e) => setCdForm({ ...cdForm, targetDate: e.target.value })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Location</span>
                <input
                  value={cdForm.location}
                  onChange={(e) => setCdForm({ ...cdForm, location: e.target.value })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Registration / Details URL</span>
                <input
                  value={cdForm.registrationUrl}
                  onChange={(e) => setCdForm({ ...cdForm, registrationUrl: e.target.value })}
                  placeholder="/admissions"
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Priority (0–100)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={cdForm.priority}
                  onChange={(e) => setCdForm({ ...cdForm, priority: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ht-text)]">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={cdForm.isPublished}
                  onChange={(e) => setCdForm({ ...cdForm, isPublished: e.target.checked })}
                />
                <span>Published</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={cdForm.isFeatured}
                  onChange={(e) => setCdForm({ ...cdForm, isFeatured: e.target.checked })}
                />
                <span>Featured on Website</span>
              </label>
              <button
                type="submit"
                disabled={busy === 'create-cd'}
                className="ml-auto rounded-lg bg-[#102D50] px-4 py-2 font-extrabold text-white cursor-pointer"
              >
                Save Countdown
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] divide-y divide-[var(--ht-border)]">
            {countdowns.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--ht-text-muted)]">
                No custom countdowns saved yet.
              </p>
            ) : (
              countdowns.map((cd) => (
                <div key={cd.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1769AA] dark:text-sky-300">
                      {COUNTDOWN_CATEGORY_LABELS[cd.category]} · Priority {cd.priority}
                      {cd.isFeatured ? ' · Featured' : ''}
                    </p>
                    <p className="text-sm font-extrabold text-[var(--ht-text)]">{cd.title}</p>
                    <p className="text-[var(--ht-text-muted)]">
                      {formatNairobiDateTime(cd.targetDate)} ·{' '}
                      <LiveCountdown targetDate={cd.targetDate} variant="compact" />
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleCountdown(cd, 'isPublished')}
                      className="rounded-lg border border-[var(--ht-border)] px-3 py-1.5 font-bold text-[var(--ht-text)] cursor-pointer"
                    >
                      {cd.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleCountdown(cd, 'isFeatured')}
                      className="rounded-lg border border-[var(--ht-border)] px-3 py-1.5 font-bold text-[var(--ht-text)] cursor-pointer"
                    >
                      {cd.isFeatured ? 'Unfeature' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCountdown(cd.id)}
                      aria-label={`Delete ${cd.title}`}
                      className="rounded-lg border border-[var(--ht-border)] p-1.5 text-red-700 dark:text-red-300 cursor-pointer"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default GraduationAdminDashboard;
