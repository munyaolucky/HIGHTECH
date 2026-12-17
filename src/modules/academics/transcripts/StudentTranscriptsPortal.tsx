import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  MessageSquareWarning,
  Plus,
} from 'lucide-react';
import { AcademicExportActions } from '../../../components/ui/AcademicExportActions';
import { formatNairobiDateTime } from '../../college-events/countdown/countdown.engine';
import { studentAcademicApi } from '../../student/academic/studentAcademicApi';
import type { AcademicTranscript, TranscriptType } from './transcript.types';
import { transcriptsApi } from './transcripts.api';

export function StudentTranscriptsPortal() {
  const [records, setRecords] = useState<AcademicTranscript[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showRequest, setShowRequest] = useState(false);

  const [form, setForm] = useState({
    transcriptType: 'INTERIM' as TranscriptType,
    programmeName: '',
    qualificationName: '',
    purpose: '',
  });

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailsById, setDetailsById] = useState<Record<string, AcademicTranscript>>({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);

  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await transcriptsApi.listMine();
      setRecords(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your transcripts.');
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

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await transcriptsApi.request({
        transcriptType: form.transcriptType,
        programmeName: form.programmeName.trim(),
        qualificationName: form.qualificationName.trim() || form.programmeName.trim(),
        purpose: form.purpose.trim() || undefined,
      });
      setShowRequest(false);
      setForm({
        transcriptType: 'INTERIM',
        programmeName: '',
        qualificationName: '',
        purpose: '',
      });
      setFeedback(
        `Transcript request ${created.transcriptNumber} has been submitted to the Academic Registry.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit transcript request.');
    } finally {
      setBusy(false);
    }
  };

  const toggleExpand = async (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    if (detailsById[id]) return;
    setLoadingDetailId(id);
    try {
      const { transcript } = await transcriptsApi.getDetail(id);
      setDetailsById((prev) => ({ ...prev, [id]: transcript }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load transcript breakdown.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const submitCorrection = async (id: string) => {
    setError(null);
    setFeedback(null);
    try {
      await transcriptsApi.requestCorrection(id, noteText);
      setNoteFor(null);
      setNoteText('');
      setFeedback('Your transcript correction inquiry has been sent to the Academic Registrar.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit correction request.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ht-border)] pb-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--ht-text)]">My Academic Transcripts</h2>
          <p className="text-xs text-[var(--ht-text-muted)]">
            Request interim or final official transcripts. Official PDF and CSV downloads unlock
            once the Academic Registrar approves and issues your verified snapshot.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowRequest((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus size={14} aria-hidden="true" />
          <span>{showRequest ? 'Close Form' : 'Request Transcript'}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-semibold text-red-800 dark:text-red-200"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
        >
          {feedback}
        </div>
      )}

      <section
        aria-label="Direct academic exports"
        className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-[var(--ht-text)]">Direct Academic Exports</h3>
          <p className="text-xs text-[var(--ht-text-muted)]">
            Download live academic reports or unofficial transcript statements compiled from
            officially released results for personal reference. Official QR-verified transcripts
            issued by the Academic Registrar appear below.
          </p>
        </div>
        <AcademicExportActions
          compact
          ariaLabel="Direct academic report and unofficial transcript downloads"
          onSuccess={(msg) => {
            setError(null);
            setFeedback(msg);
          }}
          onError={(msg) => {
            setFeedback(null);
            setError(msg);
          }}
          items={[
            {
              id: 'direct-report-pdf',
              label: 'Academic Report PDF',
              format: 'pdf',
              variant: 'primary',
              onExport: () => studentAcademicApi.downloadExport('report', 'pdf'),
            },
            {
              id: 'direct-report-csv',
              label: 'Report CSV',
              format: 'csv',
              variant: 'secondary',
              onExport: () => studentAcademicApi.downloadExport('report', 'csv'),
            },
            {
              id: 'direct-transcript-pdf',
              label: 'Unofficial Transcript PDF',
              format: 'pdf',
              variant: 'secondary',
              onExport: () => studentAcademicApi.downloadExport('transcript', 'pdf'),
            },
            {
              id: 'direct-transcript-csv',
              label: 'Transcript CSV',
              format: 'csv',
              variant: 'secondary',
              onExport: () => studentAcademicApi.downloadExport('transcript', 'csv'),
            },
          ]}
        />
      </section>

      {showRequest && (
        <form
          onSubmit={handleRequestSubmit}
          className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4 text-xs"
        >
          <h3 className="text-sm font-bold text-[var(--ht-text)]">Request Official Transcript</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ht-text-muted)]">Transcript Edition</span>
              <select
                value={form.transcriptType}
                onChange={(e) =>
                  setForm({ ...form, transcriptType: e.target.value as TranscriptType })
                }
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              >
                <option value="INTERIM">Interim Transcript (completed semesters)</option>
                <option value="FINAL">Final Transcript (requires completed programme)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ht-text-muted)]">Programme Name *</span>
              <input
                required
                value={form.programmeName}
                onChange={(e) => setForm({ ...form, programmeName: e.target.value })}
                placeholder="Diploma in Information Communication Technology"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ht-text-muted)]">
                Qualification Title (optional)
              </span>
              <input
                value={form.qualificationName}
                onChange={(e) => setForm({ ...form, qualificationName: e.target.value })}
                placeholder="Leave blank to match programme name"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ht-text-muted)]">Purpose (optional)</span>
              <input
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="Scholarship, attachment, employment, or further study"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#1769AA] px-4 py-2 font-semibold text-white cursor-pointer"
            >
              {busy ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs text-[var(--ht-text-muted)] py-4">Loading transcripts...</p>
      ) : records.length === 0 ? (
        <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-10 text-center space-y-2">
          <FileText size={26} className="mx-auto text-[var(--ht-text-subtle)]" aria-hidden="true" />
          <p className="text-sm font-bold text-[var(--ht-text)]">No transcript requests yet</p>
          <p className="text-xs text-[var(--ht-text-muted)]">
            Submit a request for an interim or final official transcript to start Academic Registry review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((rec) => {
            const isExpanded = expandedId === rec.id;
            const detail = detailsById[rec.id];
            return (
              <article
                key={rec.id}
                className={`grad-credential-sheet p-5 space-y-3 ${
                  rec.status === 'ISSUED'
                    ? 'grad-credential-sheet--verified'
                    : rec.status === 'REVOKED'
                    ? 'grad-credential-sheet--revoked'
                    : rec.status === 'SUPERSEDED'
                    ? 'grad-credential-sheet--superseded'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                  <span className="font-mono font-bold tabular-nums text-[var(--ht-text-subtle)]">
                    {rec.transcriptNumber} · {rec.transcriptType === 'FINAL' ? 'Final' : 'Interim'} · v{rec.version}
                  </span>
                  <span
                    className={
                      rec.status === 'ISSUED'
                        ? 'font-bold text-emerald-700 dark:text-emerald-300'
                        : rec.status === 'REVOKED'
                        ? 'font-bold text-red-700 dark:text-red-300'
                        : 'font-bold text-amber-800 dark:text-amber-300'
                    }
                  >
                    {rec.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-[var(--ht-text)]">{rec.programmeName}</h3>
                  <p className="text-xs text-[var(--ht-text-muted)] tabular-nums">
                    {rec.cumulativeGpa !== null && rec.cumulativeGpa !== undefined
                      ? `Cumulative GPA ${rec.cumulativeGpa.toFixed(2)}`
                      : 'Awaiting approved results snapshot'}
                    {rec.cumulativeAverage !== null && rec.cumulativeAverage !== undefined
                      ? ` · Average ${rec.cumulativeAverage.toFixed(1)}%`
                      : ''}
                    {rec.classification ? ` · ${rec.classification}` : ''}
                    {rec.issuedAt ? ` · Issued ${formatNairobiDateTime(rec.issuedAt)}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ht-border)] text-xs">
                  {rec.status === 'ISSUED' ? (
                    <AcademicExportActions
                      ariaLabel={`Download official transcript ${rec.transcriptNumber}`}
                      onSuccess={(msg) => {
                        setError(null);
                        setFeedback(msg);
                      }}
                      onError={(msg) => {
                        setFeedback(null);
                        setError(msg);
                      }}
                      items={[
                        {
                          id: `official-pdf-${rec.id}`,
                          label: 'Download Official PDF',
                          format: 'pdf',
                          variant: 'primary',
                          onExport: () =>
                            transcriptsApi.downloadTranscript(rec.id, 'pdf', rec.transcriptNumber),
                        },
                        {
                          id: `official-csv-${rec.id}`,
                          label: 'Export CSV',
                          format: 'csv',
                          variant: 'secondary',
                          onExport: () =>
                            transcriptsApi.downloadTranscript(rec.id, 'csv', rec.transcriptNumber),
                        },
                      ]}
                    />
                  ) : (
                    <span className="text-[var(--ht-text-subtle)]">
                      Download unavailable while {rec.status.replace(/_/g, ' ').toLowerCase()}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void toggleExpand(rec.id)}
                    aria-expanded={isExpanded}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--ht-border)] px-3 py-1.5 font-semibold text-[var(--ht-text)] cursor-pointer whitespace-nowrap"
                  >
                    {isExpanded ? (
                      <ChevronUp size={13} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={13} aria-hidden="true" />
                    )}
                    <span>{isExpanded ? 'Hide Snapshot' : 'Preview Snapshot'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNoteFor(noteFor === rec.id ? null : rec.id);
                      setNoteText(rec.correctionRequestNote ?? '');
                    }}
                    className="ml-auto inline-flex items-center gap-1 font-semibold text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquareWarning size={13} aria-hidden="true" />
                    <span>Request Correction</span>
                  </button>
                </div>

                {isExpanded && (
                  <div className="pt-3 border-t border-[var(--ht-border)] space-y-3 text-xs">
                    {loadingDetailId === rec.id ? (
                      <p className="text-[var(--ht-text-muted)]">Loading academic snapshot...</p>
                    ) : !detail || !detail.units || detail.units.length === 0 ? (
                      <p className="text-[var(--ht-text-muted)]">
                        No approved unit snapshot has been compiled for this request yet.
                      </p>
                    ) : (
                      <>
                        {detail.semesters && detail.semesters.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {detail.semesters.map((sem, idx) => (
                              <div
                                key={sem.id ?? idx}
                                className="rounded-lg bg-[var(--ht-surface-muted)] px-3.5 py-2.5 tabular-nums"
                              >
                                <p className="font-semibold text-[var(--ht-text)]">
                                  {sem.academicYear} · {sem.semester}
                                </p>
                                <p className="text-[11px] text-[var(--ht-text-muted)]">
                                  Credits {sem.creditsEarned}/{sem.creditsAttempted}
                                  {sem.semesterGpa !== null ? ` · GPA ${sem.semesterGpa.toFixed(2)}` : ''}
                                  {sem.averageScore !== null ? ` · ${sem.averageScore.toFixed(1)}%` : ''}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead className="border-b border-[var(--ht-border)] text-[var(--ht-text-muted)]">
                              <tr>
                                <th className="py-1.5 pr-3">Term</th>
                                <th className="py-1.5 pr-3">Code</th>
                                <th className="py-1.5 pr-3">Unit Title</th>
                                <th className="py-1.5 pr-3 text-right">Credits</th>
                                <th className="py-1.5 pr-3 text-right">Final</th>
                                <th className="py-1.5 pr-3">Grade</th>
                                <th className="py-1.5 text-right">Points</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--ht-border)] tabular-nums">
                              {detail.units.map((u, i) => (
                                <tr key={u.id ?? i}>
                                  <td className="py-1.5 pr-3 text-[var(--ht-text-muted)]">
                                    {u.academicYear} · {u.semester}
                                  </td>
                                  <td className="py-1.5 pr-3 font-mono font-semibold">{u.unitCode}</td>
                                  <td className="py-1.5 pr-3">{u.unitName}</td>
                                  <td className="py-1.5 pr-3 text-right font-mono">{u.creditUnits}</td>
                                  <td className="py-1.5 pr-3 text-right font-mono">
                                    {u.finalScore !== null && u.finalScore !== undefined
                                      ? u.finalScore.toFixed(1)
                                      : '—'}
                                  </td>
                                  <td className="py-1.5 pr-3 font-bold">{u.grade ?? '—'}</td>
                                  <td className="py-1.5 text-right font-mono">
                                    {u.gradePoints !== null && u.gradePoints !== undefined
                                      ? u.gradePoints.toFixed(2)
                                      : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {noteFor === rec.id && (
                  <div className="space-y-2 pt-2">
                    <textarea
                      rows={2}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Describe the unit mark, spelling, or programme detail requiring review"
                      className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-xs text-[var(--ht-text)]"
                    />
                    <button
                      type="button"
                      onClick={() => void submitCorrection(rec.id)}
                      className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Send to Registrar
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default StudentTranscriptsPortal;
