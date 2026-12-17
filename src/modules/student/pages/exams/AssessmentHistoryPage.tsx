import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import { AuthContext } from '../../../../auth/AuthProvider';
import { PortalCard, PortalEmptyState, PortalPageHeader } from '../../../../components/ui/PortalUI';
import { downloadStudentDocument } from '../../../../lib/download';
import { STUDENT_ASSESSMENT_TYPES } from '../../../../types/studentPortal';
import {
  ExamWorkspaceProps,
  examWorkspaceFetch,
  getStatusTextClasses,
} from './examWorkspaceUtils';

interface HistoryRecord {
  id: string;
  unitCode: string;
  title: string;
  assessmentType: string;
  termLabel: string;
  status: string;
  dateLabel: string;
  scoreLabel: string;
  feedback?: string;
}

export default function AssessmentHistoryPage({
  onNotify,
}: ExamWorkspaceProps) {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const regNo = user?.registrationNumber || 'STUDENT';

  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [query, setQuery] = useState('');
  const [termFilter, setTermFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const [resRes, asmRes, pracRes] = await Promise.all([
        examWorkspaceFetch<{
          results?: Array<{
            id: string;
            moduleCode: string;
            examTitle: string;
            examBody: string;
            totalScore: number;
            totalMarks: number;
            grade: string;
            lecturerFeedback: string;
            submittedAt: string;
          }>;
        }>('/api/student/academic/results'),
        examWorkspaceFetch<{
          assessments?: Array<{
            id: string;
            unitCode: string;
            title: string;
            assessmentMode: string;
            status: string;
            endsAt: string | null;
            totalMarks: number | null;
          }>;
        }>('/api/student/academic/assessments'),
        examWorkspaceFetch<
          Array<{
            id: string;
            questionId: string;
            status: string;
            submittedAt: string;
            scoreAwarded?: number;
            maxMarks?: number;
            reviewerComment?: string;
          }>
        >('/api/exam-engine/candidate/practical/submissions'),
      ]);

      const merged: HistoryRecord[] = [];
      for (const r of resRes?.results ?? []) {
        merged.push({
          id: `res-${r.id}`,
          unitCode: r.moduleCode,
          title: r.examTitle,
          assessmentType: r.examBody.replace(/_/g, ' '),
          termLabel: new Date(r.submittedAt).getFullYear().toString(),
          status: `Released (${r.grade})`,
          dateLabel: new Date(r.submittedAt).toLocaleDateString(),
          scoreLabel: `${r.totalScore} / ${r.totalMarks}`,
          feedback: r.lecturerFeedback || undefined,
        });
      }

      for (const a of asmRes?.assessments ?? []) {
        const norm = a.status.toUpperCase();
        if (norm === 'SUBMITTED' || norm === 'COMPLETED' || norm === 'MARKED' || norm === 'RELEASED') {
          merged.push({
            id: `asm-${a.id}`,
            unitCode: a.unitCode,
            title: a.title,
            assessmentType: a.assessmentMode || 'Assessment',
            termLabel: a.endsAt ? new Date(a.endsAt).getFullYear().toString() : 'Current Term',
            status: a.status,
            dateLabel: a.endsAt ? new Date(a.endsAt).toLocaleDateString() : 'Recorded',
            scoreLabel: a.totalMarks ? `Out of ${a.totalMarks}` : 'Recorded',
          });
        }
      }

      for (const p of Array.isArray(pracRes) ? pracRes : []) {
        merged.push({
          id: `prac-${p.id}`,
          unitCode: p.questionId,
          title: 'Practical Evidence Submission',
          assessmentType: 'Practical',
          termLabel: new Date(p.submittedAt).getFullYear().toString(),
          status: p.status,
          dateLabel: new Date(p.submittedAt).toLocaleDateString(),
          scoreLabel:
            typeof p.scoreAwarded === 'number'
              ? `${p.scoreAwarded} / ${p.maxMarks ?? 100}`
              : 'Awaiting Marking',
          feedback: p.reviewerComment,
        });
      }

      setRecords(merged);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const terms = Array.from(new Set(records.map((i) => i.termLabel)));

  const filtered = records.filter((item) => {
    if (termFilter !== 'ALL' && item.termLabel !== termFilter) return false;
    if (
      typeFilter !== 'ALL' &&
      !item.assessmentType.toLowerCase().includes(typeFilter.toLowerCase())
    ) {
      return false;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.unitCode.toLowerCase().includes(q) ||
        item.assessmentType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Assessment History"
        title="Assessment History"
        description="Complete archive of submitted coursework, graded CATs, practical logs, CBT scripts, and past sittings."
      >
        <button
          type="button"
          onClick={() =>
            void loadHistory().then(() => onNotify('ok', 'Assessment history refreshed.'))
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => {
            downloadStudentDocument(
              `Assessment_History_${regNo.replace(/\//g, '_')}.txt`,
              `HIGHTECH COLLEGE ASSESSMENT ARCHIVE\nStudent: ${user?.fullName ?? 'Student'} (${regNo})\n\n` +
                (filtered.length > 0
                  ? filtered
                      .map(
                        (a) =>
                          `${a.termLabel}\t${a.unitCode}\t${a.assessmentType}\t${a.title}\tStatus: ${a.status}\tScore: ${a.scoreLabel}`
                      )
                      .join('\n')
                  : 'No historical assessment records found.')
            );
            onNotify('ok', 'Assessment history archive downloaded.');
          }}
          className="px-3.5 py-2 rounded-lg bg-[#102D50] hover:bg-[#0b203a] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download size={14} /> Export History
        </button>
      </PortalPageHeader>

      <PortalCard
        title={`Completed & Historical Assessments (${filtered.length})`}
        description="Chronological submission record with score breakdown and evaluator feedback."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pb-5 mb-2 border-b border-slate-200/80 dark:border-slate-800">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search archive by unit or title..."
              aria-label="Search assessment history"
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          <select
            value={termFilter}
            onChange={(e) => setTermFilter(e.target.value)}
            aria-label="Filter by academic term"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          >
            <option value="ALL">All Academic Terms ({terms.length})</option>
            {terms.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by assessment category"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          >
            <option value="ALL">All Assessment Categories</option>
            {STUDENT_ASSESSMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <PortalEmptyState
            title={loading ? 'Loading archive...' : 'No matching historical records'}
            description="Completed coursework submissions, practical evidence logs, and released results appear here."
            actionLabel="Reset Filters"
            onAction={() => {
              setQuery('');
              setTermFilter('ALL');
              setTypeFilter('ALL');
            }}
          />
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="py-4 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="font-semibold text-[#1769AA] dark:text-blue-400">
                      {item.unitCode}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">{item.termLabel}</span>
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>
                    <span className={`font-semibold ${getStatusTextClasses(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                  <strong className="block text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </strong>
                  <p className="text-slate-600 dark:text-slate-300">
                    {item.assessmentType} · {item.dateLabel}
                  </p>
                  {item.feedback && (
                    <p className="text-slate-500 dark:text-slate-400 italic">
                      Feedback: “{item.feedback}”
                    </p>
                  )}
                </div>
                <div className="sm:text-right font-mono tabular-nums shrink-0">
                  <strong className="text-base font-bold text-[#102D50] dark:text-white block">
                    {item.scoreLabel}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </PortalCard>
    </div>
  );
}
