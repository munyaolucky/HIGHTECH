import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  FileCheck,
  Monitor,
  RefreshCw,
} from 'lucide-react';
import { AuthContext } from '../../../../auth/AuthProvider';
import { AcademicExportActions } from '../../../../components/ui/AcademicExportActions';
import { PortalCard, PortalPageHeader } from '../../../../components/ui/PortalUI';
import { studentAcademicApi } from '../../academic/studentAcademicApi';
import {
  ExamWorkspaceProps,
  examWorkspaceFetch,
  formatCountdownLabel,
  getStatusTextClasses,
} from './examWorkspaceUtils';

interface DashboardState {
  assessments: Array<{
    id: string;
    code: string;
    title: string;
    unitCode: string;
    subject: string;
    kind: string;
    totalMarks: number | null;
    endsAt: string | null;
    status: string;
  }>;
  timetableEntries: Array<{
    id: string;
    reference: string;
    title: string;
    moduleCode: string;
    examBody: string;
    scheduledDate: string;
    startTime: string;
    room: string;
    workstation: string | null;
  }>;
  results: Array<{
    id: string;
    examTitle: string;
    moduleCode: string;
    totalScore: number;
    totalMarks: number;
    percentage: number;
    grade: string;
    lecturerFeedback: string;
  }>;
  progress: {
    programmeName: string | null;
    gpa: number | null;
    averagePercentage: number | null;
    releasedResultsCount: number;
    totalRegisteredCredits: number;
    completedModulesCount: number;
    attendanceRatePct: number;
    meetsExamAttendanceThreshold: boolean;
  } | null;
  fees: {
    outstandingBalance: number;
    progressPercent: number;
    clearanceStatus: string;
  } | null;
  libraryCleared: boolean | null;
  unreadNotices: Array<{
    id: string;
    category: string;
    title: string;
    message: string;
    createdAt: string;
    readAt: string | null;
  }>;
}

export function StudentExamDashboard({
  onNavigate,
  onNotify,
}: ExamWorkspaceProps) {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<DashboardState>({
    assessments: [],
    timetableEntries: [],
    results: [],
    progress: null,
    fees: null,
    libraryCleared: null,
    unreadNotices: [],
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const regNo = user?.registrationNumber || '';
      const [asmRes, ttRes, resRes, progRes, feeRes, libRes, notifRes] = await Promise.all([
        examWorkspaceFetch<{ assessments?: DashboardState['assessments'] }>(
          '/api/student/academic/assessments'
        ),
        examWorkspaceFetch<{ entries?: DashboardState['timetableEntries'] }>(
          '/api/student/academic/exam-timetable'
        ),
        examWorkspaceFetch<{ results?: DashboardState['results'] }>(
          '/api/student/academic/results'
        ),
        examWorkspaceFetch<DashboardState['progress']>('/api/student/academic/progress'),
        examWorkspaceFetch<{
          outstandingBalance?: number;
          progressPercent?: number;
          clearanceStatus?: string;
        }>('/api/student/fees/overview'),
        regNo
          ? examWorkspaceFetch<{ cleared?: boolean }>(
              `/api/library/clearance/${encodeURIComponent(regNo)}`
            )
          : Promise.resolve(null),
        examWorkspaceFetch<{ items?: DashboardState['unreadNotices'] }>(
          '/api/notifications?category=ACADEMIC&unreadOnly=true'
        ),
      ]);

      setData({
        assessments: asmRes?.assessments ?? [],
        timetableEntries: ttRes?.entries ?? [],
        results: resRes?.results ?? [],
        progress: progRes ?? null,
        fees: feeRes
          ? {
              outstandingBalance: Number(feeRes.outstandingBalance ?? 0),
              progressPercent: Number(feeRes.progressPercent ?? 0),
              clearanceStatus: String(feeRes.clearanceStatus ?? 'PROVISIONAL'),
            }
          : null,
        libraryCleared: typeof libRes?.cleared === 'boolean' ? libRes.cleared : null,
        unreadNotices: notifRes?.items ?? [],
      });
    } finally {
      setLoading(false);
    }
  }, [user?.registrationNumber]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const pendingAssessments = data.assessments.filter(
    (a) => !['RELEASED', 'COMPLETED', 'SUBMITTED', 'MARKED'].includes(a.status.toUpperCase())
  );
  const upcomingExamsCount = data.timetableEntries.length;
  const averageScore = data.progress?.averagePercentage ?? 0;
  const releasedResultsCount = data.progress?.releasedResultsCount ?? data.results.length;
  const gpaLabel =
    typeof data.progress?.gpa === 'number' ? data.progress.gpa.toFixed(2) : '—';
  const feeCleared = data.fees ? data.fees.outstandingBalance <= 0 : false;
  const attendancePct = data.progress?.attendanceRatePct ?? 100;

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments"
        title="Exams & Assessments"
        description={
          data.progress?.programmeName
            ? `Assessment workspace · ${data.progress.programmeName}`
            : 'Assessment, CBT examination, timetable, clearance, and transcript workspace.'
        }
      >
        <button
          type="button"
          onClick={() => void loadDashboard().then(() => onNotify('ok', 'Assessment workspace refreshed.'))}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => onNavigate('exams-assessments')}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
        >
          All Assessments ({data.assessments.length})
        </button>
        <button
          type="button"
          onClick={() => onNavigate('exams-online')}
          className="px-3.5 py-2 rounded-lg bg-[#1769AA] hover:bg-[#12568E] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Monitor size={14} /> Online CBT Exams
        </button>
        <AcademicExportActions
          ariaLabel="Export academic summary report"
          onSuccess={(msg) => onNotify('ok', msg)}
          onError={(msg) => onNotify('err', msg)}
          items={[
            {
              id: 'dashboard-report-pdf',
              label: 'Report PDF',
              format: 'pdf',
              variant: 'primary',
              title: 'Download full academic report in PDF format',
              onExport: () => studentAcademicApi.downloadExport('report', 'pdf'),
            },
            {
              id: 'dashboard-report-csv',
              label: 'CSV',
              format: 'csv',
              variant: 'secondary',
              title: 'Download full academic report in CSV format',
              onExport: () => studentAcademicApi.downloadExport('report', 'csv'),
            },
          ]}
        />
      </PortalPageHeader>

      <section
        aria-label="Assessment key metrics"
        className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => onNavigate('exams-assessments')}
          className="text-left p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Pending Assessments
          </span>
          <strong className="text-3xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums mt-1.5 block">
            {pendingAssessments.length}
          </strong>
          <span className="text-xs text-amber-700 dark:text-amber-400 font-medium mt-1 block">
            Active &amp; scheduled items
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exams-timetable')}
          className="text-left p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Upcoming Exams
          </span>
          <strong className="text-3xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums mt-1.5 block">
            {upcomingExamsCount}
          </strong>
          <span className="text-xs text-[#1769AA] dark:text-blue-400 font-medium mt-1 block">
            Scheduled examination sittings
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exams-results')}
          className="text-left p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Average Score
          </span>
          <strong className="text-3xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1.5 block">
            {averageScore}%
          </strong>
          <span className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-1 block">
            GPA {gpaLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exams-results')}
          className="text-left p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Released Results
          </span>
          <strong className="text-3xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums mt-1.5 block">
            {releasedResultsCount}
          </strong>
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1 block">
            Published · Registrar verified
          </span>
        </button>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          <PortalCard
            title="Upcoming Assessment Schedule"
            description="Published CBT windows and module evaluations ordered chronologically."
            action={
              <button
                type="button"
                onClick={() => onNavigate('exams-assessments')}
                className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Open Full Catalog</span>
                <ArrowRight size={13} />
              </button>
            }
          >
            {data.assessments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {loading
                  ? 'Loading published assessments...'
                  : 'No published assessments are currently open for your units.'}
              </p>
            ) : (
              <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-3 font-medium">Assessment</th>
                      <th className="py-2.5 px-3 font-medium">Unit</th>
                      <th className="py-2.5 px-3 font-medium">Window / Due</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 pl-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {data.assessments.slice(0, 6).map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 pr-3">
                          <strong className="font-semibold text-slate-900 dark:text-slate-100 block">
                            {item.title}
                          </strong>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.kind === 'CBT_EXAM' ? 'Online CBT' : 'Module Assessment'} ·{' '}
                            {item.totalMarks ?? 100} marks
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-mono font-semibold text-[#102D50] dark:text-blue-400 block">
                            {item.unitCode}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.subject}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                          <span className="text-slate-900 dark:text-slate-100 font-medium block">
                            {item.endsAt ? new Date(item.endsAt).toLocaleDateString() : 'Scheduled'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatCountdownLabel(item.endsAt)}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`text-xs font-semibold ${getStatusTextClasses(item.status)}`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(item.kind === 'CBT_EXAM' ? 'exams-online' : 'exams-practical')
                            }
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#1769AA] text-slate-800 dark:text-slate-200 font-semibold"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </PortalCard>

          <PortalCard
            title="Latest Results & Lecturer Feedback"
            description="Officially moderated and Registrar-released examination outcomes."
            action={
              <button
                type="button"
                onClick={() => onNavigate('exams-results')}
                className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                View All Results
              </button>
            }
          >
            {data.results.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Released results and evaluator comments will appear here once approved by the Registrar.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                {data.results.slice(0, 4).map((res) => (
                  <div
                    key={res.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                        {res.moduleCode}
                      </span>
                      <strong className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {res.examTitle}
                      </strong>
                      {res.lecturerFeedback && (
                        <p className="text-slate-600 dark:text-slate-300">{res.lecturerFeedback}</p>
                      )}
                    </div>
                    <div className="sm:text-right font-mono tabular-nums shrink-0">
                      <strong className="text-base font-bold text-emerald-700 dark:text-emerald-400 block">
                        {res.totalScore} / {res.totalMarks}
                      </strong>
                      <span className="text-slate-500 dark:text-slate-400">
                        Grade {res.grade} ({res.percentage}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </PortalCard>
        </div>

        <div className="xl:col-span-4 space-y-6">
          <PortalCard
            title="Exam Eligibility & Clearance"
            description="Live attendance, finance & library permit verification."
            action={
              <button
                type="button"
                onClick={() => onNavigate('exams-clearance')}
                className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Clearance Desk
              </button>
            }
          >
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
              <div className="flex items-center justify-between py-2.5 first:pt-0">
                <span className="text-slate-600 dark:text-slate-300">Attendance Standing</span>
                <strong className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {attendancePct}%
                </strong>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-slate-600 dark:text-slate-300">Fee Clearance</span>
                <strong
                  className={`font-mono tabular-nums font-semibold ${
                    feeCleared
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {data.fees
                    ? `${data.fees.progressPercent}% (Bal KES ${data.fees.outstandingBalance.toLocaleString()})`
                    : '—'}
                </strong>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-slate-600 dark:text-slate-300">Library Clearance</span>
                <strong className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {data.libraryCleared === null
                    ? '—'
                    : data.libraryCleared
                    ? 'Cleared'
                    : 'Pending Return'}
                </strong>
              </div>
            </div>
            <div className="pt-4">
              <button
                type="button"
                onClick={() => onNavigate('exams-clearance')}
                className="w-full py-2.5 px-3 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <FileCheck size={14} /> Open Exam Permit &amp; Clearance
              </button>
            </div>
          </PortalCard>

          <PortalCard
            title={`Academic & Exam Notices (${data.unreadNotices.length})`}
            description="Unread registry announcements and schedule alerts."
          >
            {data.unreadNotices.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No unread exam notices.</p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                {data.unreadNotices.slice(0, 4).map((notice) => (
                  <div key={notice.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="font-semibold text-[#1769AA] dark:text-blue-400">
                        {notice.category}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {new Date(notice.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <strong className="text-slate-900 dark:text-slate-100 font-semibold block">
                      {notice.title}
                    </strong>
                    <p className="text-slate-600 dark:text-slate-300">{notice.message}</p>
                  </div>
                ))}
              </div>
            )}
          </PortalCard>

          <PortalCard
            title="Exam Calendar Preview"
            description="Upcoming examination timetable slots."
            action={
              <button
                type="button"
                onClick={() => onNavigate('exams-timetable')}
                className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Full Timetable
              </button>
            }
          >
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-semibold">
                <CalendarDays size={14} className="text-[#1769AA]" />
                <span>Next Confirmed Sittings</span>
              </div>
              {data.timetableEntries.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">No upcoming exam dates published yet.</p>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {data.timetableEntries.slice(0, 4).map((cal) => (
                    <div key={cal.id} className="py-2 last:pb-0">
                      <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400 block">
                        {cal.scheduledDate} {cal.startTime} · {cal.moduleCode}
                      </span>
                      <span className="text-slate-800 dark:text-slate-200 block truncate">
                        {cal.title}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </PortalCard>
        </div>
      </div>
    </div>
  );
}

export default StudentExamDashboard;
