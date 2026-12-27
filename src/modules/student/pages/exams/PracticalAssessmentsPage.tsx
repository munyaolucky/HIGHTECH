import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { PortalCard, PortalEmptyState, PortalPageHeader } from '../../../../components/ui/PortalUI';
import ModuleDocumentRepository from '../../../documents/ModuleDocumentRepository';
import { ExamWorkspaceProps, examWorkspaceFetch, getStatusTextClasses } from './examWorkspaceUtils';
import ExamVenueDirections from '../../../../components/campus/ExamVenueDirections';

interface LiveAssessmentRow {
  id: string;
  code: string;
  title: string;
  unitCode: string;
  subject: string;
  assessmentMode: string;
  totalMarks: number | null;
  endsAt: string | null;
  status: string;
}

interface PracticalSubmissionRecord {
  id: string;
  examSessionId: string;
  questionId: string;
  status: string;
  submittedAt: string;
  notes?: string;
  scoreAwarded?: number;
  maxMarks?: number;
  reviewerComment?: string;
}

export default function PracticalAssessmentsPage({
  onNavigate,
  onNotify,
  onRefresh,
}: ExamWorkspaceProps) {
  const [loading, setLoading] = useState(false);
  const [practicals, setPracticals] = useState<LiveAssessmentRow[]>([]);
  const [submissions, setSubmissions] = useState<PracticalSubmissionRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [notesState, setNotesState] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadPracticals = useCallback(async () => {
    setLoading(true);
    try {
      const [asmRes, subRes] = await Promise.all([
        examWorkspaceFetch<{ assessments?: LiveAssessmentRow[] }>(
          '/api/student/academic/assessments'
        ),
        examWorkspaceFetch<PracticalSubmissionRecord[]>(
          '/api/exam-engine/candidate/practical/submissions'
        ),
      ]);
      const filtered = (asmRes?.assessments ?? []).filter((a) => {
        const mode = `${a.assessmentMode} ${a.title}`.toLowerCase();
        return (
          mode.includes('practical') ||
          mode.includes('competency') ||
          mode.includes('lab') ||
          mode.includes('theory')
        );
      });
      setPracticals(filtered);
      setSubmissions(Array.isArray(subRes) ? subRes : []);
      setSelectedId((prev) => prev || filtered[0]?.id || '');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPracticals();
  }, [loadPracticals]);

  const activePractical = practicals.find((p) => p.id === selectedId) ?? practicals[0] ?? null;
  const currentNote = activePractical ? notesState[activePractical.id] ?? '' : '';

  const handleSubmitPracticalEvidence = async () => {
    if (!activePractical) return;
    if (currentNote.trim().length < 5) {
      onNotify('err', 'Provide your lab observation summary (at least 5 characters) before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/exam-engine/candidate/practical/submit', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examSessionId: activePractical.id,
          questionId: activePractical.code,
          notes: currentNote.trim(),
          unitCode: activePractical.unitCode,
        }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) {
        onNotify('err', json?.error ?? 'Could not submit practical evidence.');
        return;
      }
      onNotify('ok', `Practical evidence submitted for ${activePractical.unitCode}.`);
      setNotesState((prev) => ({ ...prev, [activePractical.id]: '' }));
      onRefresh();
      await loadPracticals();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Practical Assessments"
        title="Practical & Competency Assessments"
        description="Record workshop observations, track competency evaluations, and upload practical evidence files."
      >
        <button
          type="button"
          onClick={() =>
            void loadPracticals().then(() => onNotify('ok', 'Practical assessments refreshed.'))
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => onNavigate('exams-assessments')}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
        >
          All Assessments
        </button>
      </PortalPageHeader>

      {practicals.length === 0 ? (
        <PortalCard title="Practical Assessments">
          <PortalEmptyState
            title={loading ? 'Loading practical assessments...' : 'No scheduled practical units yet'}
            description="Competency and workshop assessments for your enrolled units will appear here once assigned."
            actionLabel="Open My Assessments"
            onAction={() => onNavigate('exams-assessments')}
          />
        </PortalCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-200/75 dark:divide-slate-800">
            {practicals.map((prac) => {
              const isSelected = activePractical?.id === prac.id;
              return (
                <button
                  key={prac.id}
                  type="button"
                  onClick={() => setSelectedId(prac.id)}
                  className={`w-full text-left p-4 transition-colors text-xs space-y-1 ${
                    isSelected
                      ? 'bg-[#eff6ff] dark:bg-blue-950/35'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                      {prac.unitCode} · {prac.assessmentMode}
                    </span>
                    <span className={`font-semibold ${getStatusTextClasses(prac.status)}`}>
                      {prac.status}
                    </span>
                  </div>
                  <strong className="text-sm font-semibold text-[#102D50] dark:text-white block">
                    {prac.title}
                  </strong>
                  <span className="text-slate-500 dark:text-slate-400 block font-mono tabular-nums">
                    {prac.subject} · {prac.totalMarks ?? 100} marks
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {activePractical && (
              <PortalCard
                title={activePractical.title}
                description={`${activePractical.unitCode} · ${activePractical.subject} · ${activePractical.totalMarks ?? 100} marks`}
              >
                <div className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-slate-900 dark:text-white">
                      Lab Observations / Practical Evidence Summary
                    </label>
                    <textarea
                      rows={4}
                      value={currentNote}
                      onChange={(e) =>
                        setNotesState((prev) => ({
                          ...prev,
                          [activePractical.id]: e.target.value,
                        }))
                      }
                      placeholder="Document your configuration steps, measurements, or practical verification notes..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex justify-end pt-2 border-t border-slate-200/75 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmitPracticalEvidence()}
                      className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <CheckCircle2 size={14} />{' '}
                      {submitting ? 'Submitting...' : 'Submit Practical Evidence'}
                    </button>
                  </div>
                </div>
              </PortalCard>
            )}
          </div>
        </div>
      )}

      <PortalCard
        title={`Recorded Practical Submissions (${submissions.length})`}
        description="Practical submissions queued for lecturer or TVET CDACC assessor evaluation."
      >
        {submissions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No practical evidence logs submitted yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                    {sub.questionId} · {sub.status}
                  </span>
                  {sub.notes && (
                    <p className="text-slate-800 dark:text-slate-100 mt-0.5">{sub.notes}</p>
                  )}
                  <span className="text-slate-500 dark:text-slate-400 font-mono">
                    Submitted {new Date(sub.submittedAt).toLocaleString()}
                  </span>
                </div>
                {typeof sub.scoreAwarded === 'number' && (
                  <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {sub.scoreAwarded} / {sub.maxMarks ?? 100}
                  </strong>
                )}
              </div>
            ))}
          </div>
        )}
      </PortalCard>

      <ExamVenueDirections
        venueName="Practical Workshops & Computer Laboratories"
        sessionTimeLabel="Wear required PPE and bring student ID"
      />

      <ModuleDocumentRepository
        moduleKey="STUDENT"
        fixedCategory="PRACTICAL_PROJECT_FILE"
        isStudentView={true}
        compact={true}
        courseOrClass={activePractical?.unitCode}
        defaultRecipient="Practical Assessor / Examiner"
        title="Practical & Project Evidence Vault (Central DMS)"
        description="Upload source bundles, screenshots, lab reports, and TVET CDACC competency evidence securely."
      />
    </div>
  );
}
