import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { GraduationCountdown } from './GraduationCountdown';
import { graduationApi, type StudentGraduationOverview } from './graduation.api';
import { canStudentRegisterWithEligibility } from './graduation.eligibility';
import {
  REQUIRED_CLEARANCE_DEPARTMENTS,
  VALID_GOWN_SIZES,
} from './graduation.types';

function labelOf(status: string): string {
  return status.replace(/_/g, ' ');
}

export function StudentGraduationPortal() {
  const [data, setData] = useState<StudentGraduationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [attendanceConfirmed, setAttendanceConfirmed] = useState(true);
  const [guestCount, setGuestCount] = useState(2);
  const [gownSize, setGownSize] = useState('M');
  const [remarks, setRemarks] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await graduationApi.getMyGraduation();
      setData(overview);
      if (overview.event) {
        setGuestCount((prev) => Math.min(prev, overview.event!.maximumGuests));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load graduation status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setLoading(false);
      return;
    }
    void load();
  }, [load]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.event) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await graduationApi.registerForGraduation(data.event.id, {
        attendanceConfirmed,
        guestCount,
        gownSize: attendanceConfirmed ? gownSize : undefined,
        remarks: remarks.trim() || undefined,
      });
      setSuccessMsg(
        'Graduation registration submitted. Your four departmental clearances are now pending review.'
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit registration.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="text-xs text-[var(--ht-text-muted)] py-6">Loading graduation portal...</p>;
  }

  if (error && !data) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs font-semibold text-red-800 dark:text-red-200"
      >
        {error}
      </div>
    );
  }

  if (!data?.event) {
    return (
      <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-10 text-center space-y-2">
        <GraduationCap size={28} className="mx-auto text-[var(--ht-text-subtle)]" aria-hidden="true" />
        <h2 className="text-base font-extrabold text-[var(--ht-text)]">
          No Active Graduation Ceremony
        </h2>
        <p className="text-xs text-[var(--ht-text-muted)]">
          The Academic Registrar has not yet published the next graduation ceremony schedule.
        </p>
      </div>
    );
  }

  const { event, eligibility, registration, clearanceSummary, registrationWindow } = data;
  const canRegister =
    !registration &&
    registrationWindow.open &&
    canStudentRegisterWithEligibility(eligibility?.status);
  const byDept = new Map((registration?.clearances ?? []).map((c) => [c.department, c]));

  return (
    <div className="space-y-6">
      <GraduationCountdown
        title={event.title}
        academicYear={event.academicYear}
        description={event.description}
        ceremonyDate={event.ceremonyDate}
        venue={event.venue}
        registrationClosingDate={event.registrationClosingDate}
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-semibold text-red-800 dark:text-red-200"
        >
          {error}
        </div>
      )}
      {successMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
        >
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Eligibility Status */}
        <section className="lg:col-span-5 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#1769AA]" aria-hidden="true" />
            <h2 className="text-sm font-extrabold text-[var(--ht-text)]">Academic Eligibility</h2>
          </div>

          {!eligibility ? (
            <p className="text-xs text-[var(--ht-text-muted)] leading-relaxed">
              Your academic eligibility record for this congregation has not yet been evaluated. Contact your Head of Department or the Academic Registry once final marks are approved.
            </p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex items-baseline justify-between border-b border-[var(--ht-border)] pb-2">
                <span className="font-bold text-[var(--ht-text-muted)]">Current Status</span>
                <span
                  className={
                    eligibility.status === 'APPROVED' || eligibility.status === 'ELIGIBLE'
                      ? 'font-extrabold text-emerald-700 dark:text-emerald-300'
                      : eligibility.status === 'NOT_ELIGIBLE'
                      ? 'font-extrabold text-red-700 dark:text-red-300'
                      : 'font-extrabold text-amber-800 dark:text-amber-300'
                  }
                >
                  {labelOf(eligibility.status)}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-[var(--ht-text-subtle)]">Programme</dt>
                  <dd className="font-bold text-[var(--ht-text)]">
                    {eligibility.programmeName || eligibility.programmeId}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--ht-text-subtle)]">Units Completed</dt>
                  <dd className="font-bold tabular-nums text-[var(--ht-text)]">
                    {eligibility.completedUnits} / {eligibility.requiredUnits}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--ht-text-subtle)]">Final Results Approved</dt>
                  <dd className="font-bold text-[var(--ht-text)]">
                    {eligibility.finalResultsApproved ? 'Yes' : 'Pending'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--ht-text-subtle)]">Classification</dt>
                  <dd className="font-bold text-[var(--ht-text)]">
                    {eligibility.awardClassification || 'To be confirmed'}
                  </dd>
                </div>
              </dl>
              {eligibility.reasons.length > 0 && (
                <ul className="space-y-1 border-t border-[var(--ht-border)] pt-2 text-[var(--ht-text-muted)]">
                  {eligibility.reasons.map((r) => (
                    <li key={r} className="flex items-start gap-1.5">
                      <AlertCircle size={13} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Registration & Clearance */}
        <section className="lg:col-span-7 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-[var(--ht-text)]">
            Registration &amp; Departmental Clearance
          </h2>

          {registration ? (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ht-border)] pb-3">
                <div>
                  <p className="font-extrabold text-[var(--ht-text)]">
                    Registration Status: {labelOf(registration.status)}
                  </p>
                  <p className="text-[var(--ht-text-muted)]">
                    {registration.attendanceConfirmed ? 'Attending in person' : 'Graduating in absentia'} ·{' '}
                    Gown: {registration.gownSize || 'N/A'} · Guests: {registration.guestCount}
                    {registration.seatNumber ? ` · Seat: ${registration.seatNumber}` : ''}
                  </p>
                </div>
                {clearanceSummary && (
                  <span className="font-extrabold tabular-nums text-[#1769AA] dark:text-sky-300">
                    {clearanceSummary.completionPercentage}% cleared
                  </span>
                )}
              </div>

              {clearanceSummary && (
                <progress
                  value={clearanceSummary.clearedCount + clearanceSummary.waivedCount}
                  max={clearanceSummary.totalRequired}
                  className={
                    clearanceSummary.isFullyCleared
                      ? 'grad-progress grad-progress--complete'
                      : 'grad-progress'
                  }
                  aria-label="Overall graduation clearance progress"
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {REQUIRED_CLEARANCE_DEPARTMENTS.map((dept) => {
                  const rec = byDept.get(dept);
                  const st = rec?.status ?? 'PENDING';
                  const ok = st === 'CLEARED' || st === 'WAIVED';
                  return (
                    <div
                      key={dept}
                      className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[var(--ht-text)]">{labelOf(dept)}</span>
                        <span
                          className={
                            ok
                              ? 'inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300'
                              : st === 'NOT_CLEARED'
                              ? 'inline-flex items-center gap-1 font-bold text-red-700 dark:text-red-300'
                              : 'inline-flex items-center gap-1 font-bold text-[var(--ht-text-subtle)]'
                          }
                        >
                          {ok ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                          <span>{labelOf(st)}</span>
                        </span>
                      </div>
                      {rec?.remarks && (
                        <p className="text-[11px] text-[var(--ht-text-muted)]">{rec.remarks}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : canRegister ? (
            <form onSubmit={handleRegister} className="space-y-4 text-xs">
              <p className="text-[var(--ht-text-muted)]">
                Submitting your registration queues Academic, Finance, Library, and Administration clearances. Final participation and certificate release remain subject to Registrar approval.
              </p>
              <label className="inline-flex items-center gap-2 font-semibold text-[var(--ht-text)]">
                <input
                  type="checkbox"
                  checked={attendanceConfirmed}
                  onChange={(e) => setAttendanceConfirmed(e.target.checked)}
                />
                <span>I confirm I will attend the ceremony in person</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-bold text-[var(--ht-text-muted)]">
                    Invited Guests (max {event.maximumGuests})
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={event.maximumGuests}
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  />
                </label>
                {attendanceConfirmed && (
                  <label className="space-y-1">
                    <span className="font-bold text-[var(--ht-text-muted)]">Academic Gown Size *</span>
                    <select
                      value={gownSize}
                      onChange={(e) => setGownSize(e.target.value)}
                      className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                    >
                      {VALID_GOWN_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <label className="block space-y-1">
                <span className="font-bold text-[var(--ht-text-muted)]">Optional Accessibility / Notes</span>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#102D50] hover:bg-[#173d6b] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Graduation Registration'}
              </button>
            </form>
          ) : (
            <p className="text-xs text-[var(--ht-text-muted)] leading-relaxed">
              {!registrationWindow.open
                ? registrationWindow.reason || 'Graduation registration is currently closed.'
                : 'Registration opens to you once your academic eligibility is confirmed by the Academic Registry.'}
            </p>
          )}
        </section>
      </div>

      {/* Programme schedule */}
      {(event.programmeItems ?? []).length > 0 && (
        <section className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[var(--ht-text)]">Order of Ceremony</h2>
          <div className="divide-y divide-[var(--ht-border)] text-xs">
            {(event.programmeItems ?? []).map((item) => (
              <div key={item.id} className="py-2.5 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[#1769AA] dark:text-sky-300 mr-3">
                    {item.timeLabel}
                  </span>
                  <span className="font-bold text-[var(--ht-text)]">{item.title}</span>
                </div>
                {item.speakerOrLead && (
                  <span className="text-[var(--ht-text-muted)]">{item.speakerOrLead}</span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default StudentGraduationPortal;
