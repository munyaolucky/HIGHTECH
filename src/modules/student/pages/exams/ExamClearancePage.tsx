import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  FileCheck,
  MapPin,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { AuthContext } from '../../../../auth/AuthProvider';
import { PortalCard, PortalPageHeader } from '../../../../components/ui/PortalUI';
import { downloadStudentDocument } from '../../../../lib/download';
import { ExamWorkspaceProps, examWorkspaceFetch } from './examWorkspaceUtils';

interface ClearanceData {
  fees: {
    progressPercent: number;
    outstandingBalance: number;
    items?: Array<{ category: string; status: string; thresholdPercent?: number }>;
  } | null;
  attendance: {
    overallAttendanceRatePct: number;
    meetsExamThreshold: boolean;
    unitSummaries: Array<{ unitCode: string; attendanceRatePct: number }>;
  } | null;
  units: Array<{ code: string; title: string; approvalStatus: string }>;
  examTimetable: Array<{
    id: string;
    moduleCode: string;
    title: string;
    scheduledDate: string;
    startTime: string;
    room: string;
    workstation: string | null;
  }>;
  library: {
    cleared: boolean;
    activeLoansCount: number;
    overdueCount: number;
    unpaidFinesKes: number;
  } | null;
  hostelsPendingCharges: number;
  programmeName: string | null;
  studentDbId: string | null;
  registrationCheck: {
    eligible: boolean;
    blockers: string[];
  } | null;
}

export default function ExamClearancePage({
  onNavigate,
  onNotify,
}: ExamWorkspaceProps) {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const regNo = user?.registrationNumber || 'STUDENT';

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ClearanceData>({
    fees: null,
    attendance: null,
    units: [],
    examTimetable: [],
    library: null,
    hostelsPendingCharges: 0,
    programmeName: null,
    studentDbId: null,
    registrationCheck: null,
  });

  const loadClearance = useCallback(async () => {
    setLoading(true);
    try {
      const regParam = user?.registrationNumber
        ? encodeURIComponent(user.registrationNumber)
        : '';

      const [feeRes, attRes, unitRes, ttRes, libRes, hostelRes, meRes] = await Promise.all([
        examWorkspaceFetch<ClearanceData['fees']>('/api/student/fees/clearance'),
        examWorkspaceFetch<ClearanceData['attendance']>('/api/student/academic/attendance'),
        examWorkspaceFetch<{ units?: ClearanceData['units']; programmeName?: string | null }>(
          '/api/student/academic/units'
        ),
        examWorkspaceFetch<{ entries?: ClearanceData['examTimetable'] }>(
          '/api/student/academic/exam-timetable'
        ),
        regParam
          ? examWorkspaceFetch<ClearanceData['library']>(`/api/library/clearance/${regParam}`)
          : Promise.resolve(null),
        examWorkspaceFetch<{ charges?: Array<{ status: string }> }>('/api/hostels/state'),
        examWorkspaceFetch<{ student?: { id?: string; programmeName?: string } }>(
          '/api/sis/students/me'
        ),
      ]);

      let registrationCheck: ClearanceData['registrationCheck'] = null;
      const studentDbId = meRes?.student?.id ?? null;
      if (studentDbId) {
        registrationCheck = await examWorkspaceFetch<ClearanceData['registrationCheck']>(
          `/api/sis/students/${encodeURIComponent(studentDbId)}/registration-check`,
          { method: 'POST', body: JSON.stringify({}) }
        );
      }

      const pendingCharges = (hostelRes?.charges ?? []).filter(
        (c) => c.status === 'INVOICED' || c.status === 'APPROVED' || c.status === 'PENDING'
      ).length;

      setData({
        fees: feeRes,
        attendance: attRes,
        units: unitRes?.units ?? [],
        examTimetable: ttRes?.entries ?? [],
        library: libRes,
        hostelsPendingCharges: pendingCharges,
        programmeName: meRes?.student?.programmeName ?? unitRes?.programmeName ?? null,
        studentDbId,
        registrationCheck,
      });
    } finally {
      setLoading(false);
    }
  }, [user?.registrationNumber]);

  useEffect(() => {
    void loadClearance();
  }, [loadClearance]);

  const feeCleared = data.fees ? data.fees.outstandingBalance <= 0 : false;
  const attendancePct = data.attendance?.overallAttendanceRatePct ?? 100;
  const attendanceCleared = data.attendance ? data.attendance.meetsExamThreshold : true;
  const attendanceUnitsMet = (data.attendance?.unitSummaries ?? []).filter(
    (u) => u.attendanceRatePct >= 75
  ).length;
  const libraryCleared = data.library ? data.library.cleared : true;
  const approvedUnitsCount = data.units.filter((u) => u.approvalStatus === 'APPROVED').length;
  const academicCleared =
    (data.registrationCheck ? data.registrationCheck.eligible : true) && data.units.length > 0;

  const checks = [
    {
      dept: 'Finance & Student Accounts',
      cleared: feeCleared,
      note: data.fees
        ? feeCleared
          ? '100% Semester Fees Settled — Final Exam Card Unlocked'
          : `Fee Clearance ${data.fees.progressPercent}% (Balance KES ${data.fees.outstandingBalance.toLocaleString()} required for final sitting)`
        : 'Sign in to verify semester fee ledger status',
      actionLabel: !feeCleared ? 'Pay via M-Pesa' : undefined,
      actionSection: 'finance' as const,
    },
    {
      dept: 'Class Attendance Compliance (75% Rule)',
      cleared: attendanceCleared,
      note: `Overall Attendance ${attendancePct}% · ${attendanceUnitsMet}/${Math.max(
        data.attendance?.unitSummaries.length ?? 0,
        data.units.length
      )} units meet the 75% threshold`,
      actionLabel: 'View Attendance',
      actionSection: 'attendance' as const,
    },
    {
      dept: 'Library Circulation Desk',
      cleared: libraryCleared,
      note: data.library
        ? data.library.cleared
          ? `Zero overdue book fines (KES ${data.library.unpaidFinesKes.toLocaleString()})`
          : `${data.library.activeLoansCount} active loan(s) / ${data.library.overdueCount} overdue (Fines KES ${data.library.unpaidFinesKes.toLocaleString()})`
        : 'Library clearance record unavailable',
      actionLabel: !libraryCleared ? 'Check Library' : undefined,
      actionSection: 'library' as const,
    },
    {
      dept: 'Hostels & Student Welfare',
      cleared: data.hostelsPendingCharges === 0,
      note:
        data.hostelsPendingCharges > 0
          ? `${data.hostelsPendingCharges} unpaid residence invoice(s)`
          : 'No pending accommodation maintenance charges',
    },
    {
      dept: 'Academic Registry / HOD',
      cleared: academicCleared,
      note:
        data.registrationCheck && data.registrationCheck.blockers.length > 0
          ? data.registrationCheck.blockers.join(' · ')
          : `${approvedUnitsCount}/${data.units.length} semester units registered and verified on nominal roll`,
    },
  ];

  const clearedCount = checks.filter((c) => c.cleared).length;

  const handleDownloadExamPermit = () => {
    downloadStudentDocument(
      `Exam_Permit_${regNo.replace(/\//g, '_')}.txt`,
      `HIGHTECH COLLEGE OFFICIAL EXAMINATION PERMIT & CLEARANCE\nStudent: ${user?.fullName ?? 'Student'}\nRegistration No: ${regNo}\nProgramme: ${data.programmeName ?? 'Enrolled Programme'}\nAttendance Standing: ${attendancePct}%\nFee Balance: KES ${(data.fees?.outstandingBalance ?? 0).toLocaleString()}\nCleared Departments: ${clearedCount}/${checks.length}\nStatus: ${
        feeCleared && attendanceCleared && libraryCleared
          ? 'CLEARED FOR ALL FINAL EXAMINATIONS'
          : 'CONDITIONAL — RESOLVE OUTSTANDING CLEARANCE CHECKS'
      }\n\nCONFIRMED SEATING & PAPERS:\n` +
        (data.examTimetable.length > 0
          ? data.examTimetable
              .map(
                (ex) =>
                  `- ${ex.moduleCode} ${ex.title} | ${ex.scheduledDate} ${ex.startTime} | ${ex.room}${
                    ex.workstation ? ` (${ex.workstation})` : ''
                  }`
              )
              .join('\n')
          : 'No invigilated hall sittings assigned yet.')
    );
    onNotify('ok', 'Official Exam Clearance Permit downloaded.');
  };

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Exam Clearance"
        title="Exam Clearance & Hall Permit"
        description="Verify 75% attendance, fee settlement, library clearance, and download your stamped Exam Card."
      >
        <button
          type="button"
          onClick={() =>
            void loadClearance().then(() =>
              onNotify('ok', 'Institutional clearance verification refreshed.')
            )
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh Clearance
        </button>
        <button
          type="button"
          onClick={handleDownloadExamPermit}
          className="px-3.5 py-2 rounded-lg bg-[#102D50] hover:bg-[#0b203a] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download size={14} /> Download Exam Permit
        </button>
      </PortalPageHeader>

      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-start gap-3">
          {feeCleared && attendanceCleared ? (
            <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert size={20} className="text-amber-600 shrink-0 mt-0.5" />
          )}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Examination Clearance Progress:{' '}
              <span className="font-mono tabular-nums">{clearedCount}</span> of{' '}
              <span className="font-mono tabular-nums">{checks.length}</span> Departments Cleared
            </h3>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
              {feeCleared
                ? 'Financial and departmental clearance checks verified against live institutional ledgers.'
                : data.fees
                ? `Settle remaining KES ${data.fees.outstandingBalance.toLocaleString()} to unlock Final Examination Hall entry.`
                : 'Sign in with your student account to evaluate departmental exam eligibility.'}
            </p>
          </div>
        </div>
        {data.fees && !feeCleared ? (
          <button
            type="button"
            onClick={() => onNavigate('finance')}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <CreditCard size={14} /> Clear Balance (KES {data.fees.outstandingBalance.toLocaleString()})
          </button>
        ) : (
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <FileCheck size={15} /> {feeCleared ? 'Permit Active' : 'Status Synced'}
          </span>
        )}
      </section>

      <PortalCard
        title="Departmental Sign-Off Checklist"
        description="Real-time verification across Finance, Attendance, Library, Hostels & Academic Registry."
      >
        <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
          {checks.map((item) => (
            <div
              key={item.dept}
              className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <strong className="text-sm font-semibold text-slate-900 dark:text-white block">
                  {item.dept}
                </strong>
                <span className="text-slate-600 dark:text-slate-300">{item.note}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {item.actionLabel && item.actionSection && (
                  <button
                    type="button"
                    onClick={() => onNavigate(item.actionSection!)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
                  >
                    {item.actionLabel}
                  </button>
                )}
                <span
                  className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
                    item.cleared
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {item.cleared ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                  <span>{item.cleared ? 'Cleared' : 'Action required'}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </PortalCard>

      <PortalCard
        title="Exam Hall Seat & Roster Assignments"
        description="Verified examination room and desk assignments linked to your Exam Permit."
      >
        {data.examTimetable.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No exam hall room allocations published yet for your registered units.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {data.examTimetable.map((ex) => (
              <div
                key={ex.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                    {ex.moduleCode} · {ex.scheduledDate}
                  </span>
                  <strong className="block text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {ex.title}
                  </strong>
                  <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mt-0.5">
                    <MapPin size={12} /> {ex.room} · {ex.startTime}
                  </span>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Workstation / Seat
                  </span>
                  <strong className="text-sm font-bold text-[#102D50] dark:text-white">
                    {ex.workstation || 'Assigned'}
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
