import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Download, Loader2, MessageSquare, RefreshCw, ShieldCheck } from 'lucide-react';
import { AuthContext } from '../../../../auth/AuthProvider';
import { PortalCard, PortalEmptyState, PortalPageHeader } from '../../../../components/ui/PortalUI';
import { downloadPdfBlob, parseContentDispositionFilename } from '../../../../lib/download';
import {
  buildAcademicTranscriptFilename,
  downloadAcademicTranscriptPdf,
} from '../../services/transcriptPdf';
import CumulativeGpaChart, { type CumulativeGpaPoint } from '../../components/CumulativeGpaChart';
import { ExamWorkspaceProps, examWorkspaceFetch } from './examWorkspaceUtils';

interface LiveResultRow {
  id: string;
  attemptRef: string;
  examTitle: string;
  examBody: string;
  moduleCode: string;
  objectiveScore: number;
  manualScore: number;
  totalScore: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  grade: string;
  lecturerFeedback: string;
  approvedByName: string | null;
  releasedAt: string | null;
}

interface LiveUnitRow {
  id: string;
  code: string;
  title: string;
  credits: number;
  lecturerName: string | null;
  academicYear: string | null;
  semesterName: string | null;
}

interface LiveTranscriptRequest {
  id: string;
  purpose: string;
  status: string;
  verificationCode?: string;
  approvedByName?: string;
  createdAt: string;
}

export default function ResultsPage({
  onNavigate,
  onNotify,
}: ExamWorkspaceProps) {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const regNo = user?.registrationNumber || 'STUDENT';

  const [loading, setLoading] = useState(false);
  const [requestingTrx, setRequestingTrx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [tab, setTab] = useState<'FINAL' | 'SCRIPTS' | 'TRANSCRIPTS'>('FINAL');
  const [results, setResults] = useState<LiveResultRow[]>([]);
  const [units, setUnits] = useState<LiveUnitRow[]>([]);
  const [gpa, setGpa] = useState<number | null>(null);
  const [gpaTrend, setGpaTrend] = useState<CumulativeGpaPoint[]>([]);
  const [programmeName, setProgrammeName] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<LiveTranscriptRequest[]>([]);

  const loadResults = useCallback(async () => {
    setLoading(true);
    try {
      const [resData, unitData, progData, trxData] = await Promise.all([
        examWorkspaceFetch<{ results?: LiveResultRow[] }>('/api/student/academic/results'),
        examWorkspaceFetch<{ programmeName?: string | null; units?: LiveUnitRow[] }>(
          '/api/student/academic/units'
        ),
        examWorkspaceFetch<{
          gpa?: number | null;
          programmeName?: string | null;
          semesterGpaTrend?: CumulativeGpaPoint[];
        }>('/api/student/academic/progress'),
        examWorkspaceFetch<{ items?: LiveTranscriptRequest[] }>('/api/sis/transcripts/requests'),
      ]);

      setResults(resData?.results ?? []);
      setUnits(unitData?.units ?? []);
      setProgrammeName(progData?.programmeName ?? unitData?.programmeName ?? null);
      setGpa(typeof progData?.gpa === 'number' ? progData.gpa : null);
      setGpaTrend(progData?.semesterGpaTrend ?? []);
      setTranscripts(trxData?.items ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  const latestTrx = transcripts[0] ?? null;

  const handleRequestOfficialTranscript = async () => {
    setRequestingTrx(true);
    try {
      const res = await fetch('/api/sis/transcripts/requests', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentRegNo: user?.registrationNumber,
          purpose: 'Official Academic Transcript Request (Student Exam Workspace)',
          copies: 1,
        }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) {
        onNotify('err', json?.error ?? 'Could not submit transcript request.');
        return;
      }
      onNotify('ok', 'Official transcript request submitted to the Academic Registrar.');
      await loadResults();
    } finally {
      setRequestingTrx(false);
    }
  };

  const handleDownloadTranscript = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    const fallbackFilename = buildAcademicTranscriptFilename(regNo);
    try {
      const res = await fetch('/api/student/academic/transcript/pdf', {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/pdf' },
      });
      if (res.status === 401 || res.status === 403) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        onNotify('err', errJson?.error ?? 'Please sign in as a student to export your transcript PDF.');
        return;
      }
      if (res.ok && (res.headers.get('content-type') || '').includes('application/pdf')) {
        const blob = await res.blob();
        const filename = parseContentDispositionFilename(
          res.headers.get('content-disposition'),
          fallbackFilename
        );
        downloadPdfBlob(filename, blob);
        onNotify('ok', `Official academic transcript PDF downloaded (${filename}).`);
        return;
      }
      throw new Error('Server transcript PDF endpoint returned an unexpected response.');
    } catch {
      const filename = downloadAcademicTranscriptPdf({
        student: {
          registrationNumber: regNo,
          fullName: user?.fullName ?? 'Student',
          programmeName,
        },
        gpa,
        results,
        units,
        semesterGpaTrend: gpaTrend,
        verification: latestTrx
          ? {
              verificationCode: latestTrx.verificationCode,
              approvedByName: latestTrx.approvedByName,
              status: latestTrx.status,
              issuedAt: latestTrx.createdAt,
            }
          : null,
      });
      onNotify('ok', `Academic transcript PDF downloaded (${filename}).`);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Results & Grades"
        title="Results & Grades"
        description="View Registrar-released examination grades, moderated CBT script scores, and official transcript requests."
      >
        <button
          type="button"
          onClick={() =>
            void loadResults().then(() => onNotify('ok', 'Results register synchronized.'))
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => onNavigate('exams-appeals')}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <MessageSquare size={14} /> Request Remarking
        </button>
        <button
          type="button"
          disabled={exportingPdf}
          onClick={() => void handleDownloadTranscript()}
          className="px-3.5 py-2 rounded-lg bg-[#102D50] hover:bg-[#0b203a] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          {exportingPdf ? (
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Download size={14} aria-hidden="true" />
          )}
          <span>{exportingPdf ? 'Generating PDF...' : 'Download Transcript PDF'}</span>
        </button>
      </PortalPageHeader>

      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div>
          <p className="font-mono text-[11px] text-[#1769AA] dark:text-blue-400 font-semibold">
            {latestTrx?.verificationCode
              ? `Verification Code ${latestTrx.verificationCode}`
              : `${results.length} Officially Released Papers`}
          </p>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
            <ShieldCheck size={15} className="text-emerald-600 shrink-0" />
            <span>
              {latestTrx?.approvedByName
                ? `Verified by ${latestTrx.approvedByName}`
                : 'Academic Registry Verified Results'}
            </span>
          </h3>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            Only moderated and Registrar-released examination outcomes appear in this official register.
          </p>
        </div>
        <div className="sm:text-right font-mono tabular-nums shrink-0 sm:pl-6 sm:border-l sm:border-slate-200 dark:sm:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400 block">Cumulative GPA</span>
          <strong className="text-2xl font-bold text-[#102D50] dark:text-blue-300">
            {typeof gpa === 'number' ? `${gpa.toFixed(2)} / 4.00` : '—'}
          </strong>
        </div>
      </section>

      {gpaTrend.length > 0 && (
        <PortalCard
          title="Cumulative GPA Trajectory"
          description="Cumulative and per-semester GPA computed across your released academic terms."
        >
          <CumulativeGpaChart series={gpaTrend} height={210} />
        </PortalCard>
      )}

      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-lg">
        {[
          { id: 'FINAL', label: `Released Unit Grades (${results.length})` },
          { id: 'SCRIPTS', label: `Registered Units (${units.length})` },
          { id: 'TRANSCRIPTS', label: `Transcript Requests (${transcripts.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as 'FINAL' | 'SCRIPTS' | 'TRANSCRIPTS')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'FINAL' && (
        <PortalCard
          title="Officially Released Examination Results"
          description="Approved marks released by the Examinations Office & Academic Registrar."
        >
          {results.length === 0 ? (
            <PortalEmptyState
              title={loading ? 'Loading released results...' : 'No released examination results yet'}
              description="Once examination scripts are moderated and released by the Registrar, scores and grades appear here."
              actionLabel="Check Assessments"
              onAction={() => onNavigate('exams-assessments')}
            />
          ) : (
            <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">Module</th>
                    <th className="py-2.5 px-3 font-medium">Paper / Examination</th>
                    <th className="py-2.5 px-3 font-medium">Exam Body</th>
                    <th className="py-2.5 px-3 font-medium text-right">Score</th>
                    <th className="py-2.5 px-3 font-medium text-right">Percentage</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {results.map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 pr-3 font-mono font-semibold text-[#102D50] dark:text-blue-400 whitespace-nowrap">
                        {r.moduleCode}
                      </td>
                      <td className="py-3 px-3">
                        <strong className="font-medium text-slate-900 dark:text-slate-100 block">
                          {r.examTitle}
                        </strong>
                        {r.lecturerFeedback && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {r.lecturerFeedback}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 font-mono">
                        {r.examBody}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {r.totalScore} / {r.totalMarks}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {r.percentage}%
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {r.grade}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PortalCard>
      )}

      {tab === 'SCRIPTS' && (
        <PortalCard
          title={`Registered Semester Units (${units.length})`}
          description="Units currently active on your nominal roll awaiting or linked to examination evaluation."
        >
          {units.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No registered academic units loaded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
              {units.map((u) => (
                <div
                  key={u.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                      {u.code} · {u.credits} credits
                    </span>
                    <strong className="block text-sm font-semibold text-slate-900 dark:text-white">
                      {u.title}
                    </strong>
                    <span className="text-slate-500 dark:text-slate-400">
                      {u.lecturerName || 'Assigned Faculty'} ·{' '}
                      {u.academicYear ? `${u.academicYear} ${u.semesterName ?? ''}` : 'Current Term'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </PortalCard>
      )}

      {tab === 'TRANSCRIPTS' && (
        <PortalCard
          title="Official Transcript Requests"
          description="Request Registrar-certified academic transcripts for employment or transfers."
          action={
            <button
              type="button"
              disabled={requestingTrx}
              onClick={() => void handleRequestOfficialTranscript()}
              className="px-3 py-1.5 rounded-lg bg-[#1769AA] hover:bg-[#12568E] disabled:opacity-50 text-white text-xs font-semibold"
            >
              {requestingTrx ? 'Submitting...' : 'Request Official Transcript'}
            </button>
          }
        >
          {transcripts.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No official transcript requests submitted yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
              {transcripts.map((item) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div>
                    <strong className="text-sm font-semibold text-slate-900 dark:text-white block">
                      {item.purpose}
                    </strong>
                    <span className="text-slate-500 dark:text-slate-400 font-mono">
                      Requested {new Date(item.createdAt).toLocaleDateString()}
                      {item.verificationCode ? ` · Code ${item.verificationCode}` : ''}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-[#1769AA] dark:text-blue-400">
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </PortalCard>
      )}
    </div>
  );
}
