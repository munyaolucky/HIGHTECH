import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  Download,
  GraduationCap,
  HelpCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

async function analyticsApi<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'include' });
  const body = await res.json().catch(() => ({ success: false, error: 'Invalid JSON response.' }));
  if (!res.ok || !body.success) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body.data as T;
}

export default function AcademicAnalyticsWorkspace({ onBack }: { onBack?: () => void }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [examsData, setExamsData] = useState<any>(null);
  const [questionData, setQuestionData] = useState<any>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [studentRegInput, setStudentRegInput] = useState('HCA/STU/2026/001');
  const [studentSummary, setStudentSummary] = useState<any>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, qn, dept, stu] = await Promise.all([
        analyticsApi<any>('/api/analytics/exams/overview'),
        analyticsApi<any>('/api/analytics/questions').catch(() => null),
        analyticsApi<any[]>('/api/analytics/departments').catch(() => []),
        analyticsApi<any>(`/api/analytics/students/${encodeURIComponent(studentRegInput)}`).catch(
          () => null
        ),
      ]);
      setExamsData(ov);
      setQuestionData(qn);
      setDepartments(dept);
      setStudentSummary(stu);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load examination analytics.');
    } finally {
      setLoading(false);
    }
  }, [studentRegInput]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const overview = examsData?.overview || {
    participationPct: 0,
    passRatePct: 0,
    averagePct: 0,
    officialResultCount: 0,
    excludedDraftCount: 0,
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
              OFFICIAL EXAMINATION ANALYTICS &amp; ACADEMIC INTELLIGENCE
            </p>
            <h1 className="text-2xl font-bold text-[#102D50] dark:text-white tracking-tight">
              Institutional Assessment Performance, Item Discrimination &amp; Readiness
            </h1>
            <p className="text-slate-600 dark:text-slate-300">
              All averages, pass rates, and item statistics are computed exclusively from approved
              and released official marks — draft scores and AI suggestions are excluded.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/api/analytics/export?format=csv"
              className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download size={14} /> Export Safe CSV
            </a>
            <a
              href="/api/analytics/export?format=json"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download size={14} /> JSON
            </a>
            <button
              type="button"
              onClick={() => void loadAnalytics()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={14} /> {loading ? 'Loading...' : 'Refresh'}
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3.5 py-2 rounded-xl bg-[#102D50] text-white font-semibold whitespace-nowrap shrink-0"
              >
                Back to Dashboard
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-red-800 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4">
            <span className="text-slate-500 dark:text-slate-400 block">Official Pass Rate</span>
            <strong className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 block">
              {overview.passRatePct}%
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4">
            <span className="text-slate-500 dark:text-slate-400 block">Official Average Score</span>
            <strong className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white block">
              {overview.averagePct}%
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4">
            <span className="text-slate-500 dark:text-slate-400 block">Official Results / Pending</span>
            <strong className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white block">
              {examsData?.officialResultsCount ?? 0} / {examsData?.pendingOrDraftExcludedCount ?? 0}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4">
            <span className="text-slate-500 dark:text-slate-400 block">Marking Turnaround</span>
            <strong className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white block">
              {examsData?.turnaround?.averageHours ?? 0} hrs
            </strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Exam Breakdown */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <BarChart3 size={16} className="text-[#1769AA]" />
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
              Examination Performance Breakdown
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-2.5 px-4">Module</th>
                  <th className="py-2.5 px-4 text-right">Official</th>
                  <th className="py-2.5 px-4 text-right">Pass Rate</th>
                  <th className="py-2.5 px-4 text-right">Average</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(examsData?.byExam || []).map((row: any) => (
                  <tr key={row.examCode}>
                    <td className="py-2.5 px-4">
                      <div className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                        {row.examCode}
                      </div>
                      <div className="text-slate-700 dark:text-slate-300">{row.examTitle}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {row.officialResultCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                      {row.passRatePct}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {row.averagePct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Question Difficulty & Item Discrimination */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <HelpCircle size={16} className="text-[#1769AA]" />
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
              Question Difficulty &amp; Upper/Lower 27% Discrimination
            </h2>
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-2.5 px-4">Question</th>
                  <th className="py-2.5 px-4 text-right">Difficulty (p)</th>
                  <th className="py-2.5 px-4 text-right">Discrimination (D)</th>
                  <th className="py-2.5 px-4">Quality</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(questionData?.items || []).map((item: any) => (
                  <tr key={item.questionId}>
                    <td className="py-2.5 px-4">
                      <span className="font-mono font-bold text-[#1769AA]">{item.code}</span>
                      <span className="block text-slate-700 dark:text-slate-300 truncate max-w-[220px]">
                        {item.title}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {item.difficultyIndex} ({item.band})
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {item.discriminationIndex}
                    </td>
                    <td className="py-2.5 px-4 font-mono">{item.discriminationQuality}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Student Performance & Qualification Readiness Inspector + Department Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <GraduationCap size={16} /> Student Academic Strengths &amp; Readiness
            </h2>
            <div className="flex gap-2">
              <input
                value={studentRegInput}
                onChange={(e) => setStudentRegInput(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <button
                type="button"
                onClick={() => void loadAnalytics()}
                className="px-3 py-1 rounded-lg bg-[#102D50] text-white font-semibold"
              >
                Inspect
              </button>
            </div>
          </div>

          {studentSummary && (
            <div className="space-y-3">
              <p className="text-slate-700 dark:text-slate-300">
                <strong>{studentSummary.studentName}</strong> ({studentSummary.studentRegNo}) · Avg{' '}
                <strong className="font-mono tabular-nums">{studentSummary.averagePercentage}%</strong> ·{' '}
                Skills Competent+: <strong className="font-mono tabular-nums">{studentSummary.skillsCompetentCount}</strong>
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
                  <strong className="text-emerald-900 dark:text-emerald-300 block mb-1">
                    Unit Strengths ({studentSummary.strengths?.length || 0})
                  </strong>
                  {(studentSummary.strengths || []).map((u: any) => (
                    <div key={u.examCode} className="font-mono">
                      {u.examCode}: {u.percentage}%
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 p-3">
                  <strong className="text-amber-900 dark:text-amber-300 block mb-1">
                    Support Areas ({studentSummary.supportAreas?.length || 0})
                  </strong>
                  {(studentSummary.supportAreas || []).map((u: any) => (
                    <div key={u.examCode} className="font-mono">
                      {u.examCode}: {u.percentage}%
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                {(studentSummary.qualificationReadiness || []).map((qr: any) => (
                  <div
                    key={qr.studentQualificationId}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 flex justify-between"
                  >
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {qr.qualificationTitle}
                    </span>
                    <span className="font-mono tabular-nums text-[#1769AA] dark:text-blue-400">
                      {qr.mandatorySatisfied}/{qr.mandatoryTotal} mandatory PASSED/WAIVED
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Building2 size={16} /> Department Official Results Summary
          </h2>
          <div className="space-y-2">
            {departments.map((d) => (
              <div
                key={d.departmentId}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                    {d.departmentCode}
                  </span>
                  <strong className="block text-slate-900 dark:text-white">{d.departmentName}</strong>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div>{d.officialResultCount} official result(s)</div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400">
                    Pass {d.passRatePct}% · Avg {d.averagePct}%
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-slate-500 flex items-center gap-1.5 pt-1">
            <ShieldCheck size={14} className="text-emerald-600" />
            All CSV exports apply formula-injection neutralization.
          </p>
        </div>
      </div>
    </div>
  );
}
