import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Award, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { AuthContext } from '../../../../auth/AuthProvider';
import { AcademicExportActions } from '../../../../components/ui/AcademicExportActions';
import { PortalCard, PortalEmptyState, PortalPageHeader } from '../../../../components/ui/PortalUI';
import { downloadStudentDocument } from '../../../../lib/download';
import { studentAcademicApi } from '../../academic/studentAcademicApi';
import CumulativeGpaChart, { type CumulativeGpaPoint } from '../../components/CumulativeGpaChart';
import { ExamWorkspaceProps, examWorkspaceFetch } from './examWorkspaceUtils';

interface ProgressOverview {
  programmeName: string | null;
  gpa: number | null;
  averagePercentage: number | null;
  releasedResultsCount: number;
  totalRegisteredCredits: number;
  completedModulesCount: number;
  registeredUnitsCount: number;
  attendanceRatePct: number;
  meetsExamAttendanceThreshold: boolean;
  progressPercent: number;
  eligibleForCertification: boolean;
  semesterGpaTrend?: CumulativeGpaPoint[];
}

interface LiveUnitRow {
  id: string;
  code: string;
  title: string;
  credits: number;
  moduleStatus: string;
  progressPercent: number | null;
  lecturerName: string | null;
}

interface LiveCertificateItem {
  id: string;
  certificateTitle: string;
  examBody: string;
  serialNumber: string;
  verificationCode?: string;
  status: string;
  issuedAt?: string;
}

export default function AcademicProgressPage({
  onNavigate,
  onNotify,
}: ExamWorkspaceProps) {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const regNo = user?.registrationNumber || 'STUDENT';

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<ProgressOverview | null>(null);
  const [units, setUnits] = useState<LiveUnitRow[]>([]);
  const [certificates, setCertificates] = useState<LiveCertificateItem[]>([]);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    try {
      const [progData, unitData, certData] = await Promise.all([
        examWorkspaceFetch<ProgressOverview>('/api/student/academic/progress'),
        examWorkspaceFetch<{ units?: LiveUnitRow[] }>('/api/student/academic/units'),
        examWorkspaceFetch<{ certificates?: LiveCertificateItem[] }>('/api/candidate/dashboard'),
      ]);
      setProgress(progData ?? null);
      setUnits(unitData?.units ?? []);
      setCertificates(certData?.certificates ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const completedModules =
    progress?.completedModulesCount ??
    units.filter((u) => u.moduleStatus === 'COMPLETED').length;
  const gpaText = typeof progress?.gpa === 'number' ? progress.gpa.toFixed(2) : '—';
  const attendancePct = progress?.attendanceRatePct ?? 100;

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Certificates & Progress"
        title="Certificates & Academic Progress"
        description="Track cumulative GPA, degree credit progression, unit standings, and verified institutional/KNEC/TVET certificates."
      >
        <button
          type="button"
          onClick={() =>
            void loadProgress().then(() => onNotify('ok', 'Academic progress synchronized.'))
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => onNavigate('exams-results')}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
        >
          View Official Transcript
        </button>
        <AcademicExportActions
          ariaLabel="Export academic progress report"
          onSuccess={(msg) => onNotify('ok', msg)}
          onError={(msg) => onNotify('err', msg)}
          items={[
            {
              id: 'progress-report-pdf',
              label: 'Report PDF',
              format: 'pdf',
              variant: 'primary',
              title: 'Download academic report PDF with GPA, units, results, and attendance',
              onExport: () => studentAcademicApi.downloadExport('report', 'pdf'),
            },
            {
              id: 'progress-report-csv',
              label: 'Report CSV',
              format: 'csv',
              variant: 'secondary',
              title: 'Download academic report CSV with GPA, units, results, and attendance',
              onExport: () => studentAcademicApi.downloadExport('report', 'csv'),
            },
          ]}
        />
      </PortalPageHeader>

      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800 text-xs overflow-hidden">
        <div className="p-5">
          <span className="font-medium text-slate-500 dark:text-slate-400 block">
            Cumulative GPA
          </span>
          <strong className="text-3xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums mt-1.5 block">
            {gpaText} / 4.00
          </strong>
          <span className="text-emerald-700 dark:text-emerald-400 font-medium mt-1 block">
            {progress?.releasedResultsCount ?? 0} released result(s) averaged
          </span>
        </div>

        <div className="p-5">
          <span className="font-medium text-slate-500 dark:text-slate-400 block">
            Programme Completion
          </span>
          <strong className="text-3xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums mt-1.5 block">
            {completedModules} / {units.length} units
          </strong>
          <progress
            value={completedModules}
            max={Math.max(1, units.length)}
            aria-label="Programme units completed"
            className="w-full h-2 mt-2.5 rounded-full overflow-hidden accent-[#1769AA] bg-slate-200 dark:bg-slate-800"
          />
        </div>

        <div className="p-5">
          <span className="font-medium text-slate-500 dark:text-slate-400 block">
            Attendance Compliance
          </span>
          <strong className="text-3xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1.5 block">
            {attendancePct}%
          </strong>
          <span className="text-slate-600 dark:text-slate-300 font-medium mt-1 block">
            {progress?.meetsExamAttendanceThreshold === false
              ? 'Below 75% exam sitting threshold'
              : 'Minimum 75% exam sitting threshold met'}
          </span>
        </div>
      </section>

      <PortalCard
        title="Cumulative GPA Trend Across Completed Semesters"
        description="Chronological semester-by-semester progression comparing Term GPA and running Cumulative GPA (4.00 scale)."
      >
        <CumulativeGpaChart
          series={progress?.semesterGpaTrend ?? []}
          height={260}
        />
      </PortalCard>

      <PortalCard
        title={`Certificates & Competency Statements (${certificates.length})`}
        description="Institutional academic certificates, TVET CDACC competencies, and issued verification codes."
      >
        {certificates.length === 0 ? (
          <PortalEmptyState
            title="No certificates issued yet"
            description="Verified institutional and national examination body certificates appear here upon programme completion and Registrar issuance."
            actionLabel="Open Certification Hub"
            onAction={() => onNavigate('certification-hub')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 dark:divide-slate-800 -mx-5 sm:-mx-6 text-xs">
            {certificates.map((cert) => (
              <div key={cert.id} className="px-5 sm:px-6 py-4 md:py-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Award size={17} className="text-[#1769AA] dark:text-blue-400 shrink-0" />
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {cert.status}
                    </span>
                  </div>
                  <strong className="text-sm font-semibold text-slate-900 dark:text-white block">
                    {cert.certificateTitle}
                  </strong>
                  <p className="text-slate-600 dark:text-slate-300">{cert.examBody}</p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Serial {cert.serialNumber}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200/75 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                    <ShieldCheck size={13} /> {cert.verificationCode || cert.serialNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      downloadStudentDocument(
                        `${cert.serialNumber.replace(/\//g, '_')}.txt`,
                        `HIGHTECH COLLEGE VERIFIED CERTIFICATE\nCredential: ${cert.certificateTitle}\nRecipient: ${user?.fullName ?? 'Student'} (${regNo})\nIssuing Body: ${cert.examBody}\nSerial: ${cert.serialNumber}\nVerification Code: ${cert.verificationCode ?? cert.serialNumber}\n`
                      );
                      onNotify('ok', `Downloaded verified certificate: ${cert.certificateTitle}`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold transition-colors"
                  >
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </PortalCard>

      <PortalCard
        title="Current Programme Unit Progress"
        description={progress?.programmeName || 'Enrolled semester units and progression standing'}
      >
        {units.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No registered units found yet. Complete semester course registration to track unit progress.
          </p>
        ) : (
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Unit Code</th>
                  <th className="py-2.5 px-3 font-medium">Course Title</th>
                  <th className="py-2.5 px-3 font-medium">Lecturer</th>
                  <th className="py-2.5 px-3 font-medium text-right">Credits</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {units.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pr-3 font-mono font-semibold text-[#102D50] dark:text-blue-400 whitespace-nowrap">
                      {u.code}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {u.title}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {u.lecturerName || 'Assigned Lecturer'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {u.credits}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 size={13} /> {u.moduleStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PortalCard>
    </div>
  );
}
