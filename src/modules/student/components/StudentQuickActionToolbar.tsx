import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  Loader2,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import type { StudentPortalSection } from '../../../services/studentPortalService';
import { downloadPdfBlob, parseContentDispositionFilename } from '../../../lib/download';
import { downloadFeeStatementPdf } from '../fees/feeDocumentsPdf';
import { studentFeesApi } from '../fees/feesApi';
import { downloadOfficialRegistrationPdf } from '../services/registrationPdf';
import { buildAcademicTranscriptFilename } from '../services/transcriptPdf';
import {
  getMyRegisteredUnits,
  type StudentAcademicUnitsResponse,
} from '../services/studentAcademicApi';

interface RegistrationEligibilityCheckResult {
  studentId: string;
  studentRegNo: string;
  eligible: boolean;
  blockers: string[];
  checks: {
    statusOk: boolean;
    currentStatus: string;
    feePercentPaid: number;
    feeCleared: boolean;
    existingCredits: number;
    requestedCredits: number;
    creditsTotal: number;
    creditsOk: boolean;
    libraryClear: boolean;
    overdueLoansCount: number;
    totalLibraryFinesKes: number;
  };
}

interface RegistrationVerificationSnapshot {
  checkedAt: string;
  eligibility: RegistrationEligibilityCheckResult | null;
  unitsData: StudentAcademicUnitsResponse | null;
  error: string | null;
}

interface StudentQuickActionToolbarProps {
  studentId: string;
  registrationNumber: string;
  feeBalance: number;
  onNavigate: (section: StudentPortalSection) => void;
  onNotify: (type: 'ok' | 'err', text: string) => void;
}

export default function StudentQuickActionToolbar({
  studentId,
  registrationNumber,
  feeBalance,
  onNavigate,
  onNotify,
}: StudentQuickActionToolbarProps) {
  const [downloadingStatement, setDownloadingStatement] = useState(false);
  const [downloadingTranscript, setDownloadingTranscript] = useState(false);
  const [verifyingRegistration, setVerifyingRegistration] = useState(false);
  const [verification, setVerification] =
    useState<RegistrationVerificationSnapshot | null>(null);

  const handleDownloadTranscriptPdf = async () => {
    if (downloadingTranscript) return;
    setDownloadingTranscript(true);
    try {
      const res = await fetch('/api/student/academic/transcript/pdf', {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/pdf' },
      });
      if (!res.ok || !(res.headers.get('content-type') || '').includes('application/pdf')) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errJson?.error || 'Unable to export your academic transcript PDF.');
      }
      const blob = await res.blob();
      const filename = parseContentDispositionFilename(
        res.headers.get('content-disposition'),
        buildAcademicTranscriptFilename(registrationNumber)
      );
      downloadPdfBlob(filename, blob);
      onNotify('ok', `Academic transcript PDF downloaded (${filename}).`);
    } catch (err) {
      onNotify(
        'err',
        err instanceof Error
          ? err.message
          : 'Unable to download your academic transcript PDF.'
      );
    } finally {
      setDownloadingTranscript(false);
    }
  };

  const handleDownloadFeeStatement = async () => {
    if (downloadingStatement) return;
    setDownloadingStatement(true);
    try {
      const statement = await studentFeesApi.getStatement();
      const filename = downloadFeeStatementPdf(statement);
      onNotify('ok', `Official fee statement PDF downloaded (${filename}).`);
    } catch (err) {
      onNotify(
        'err',
        err instanceof Error
          ? err.message
          : 'Unable to download your official fee statement PDF.'
      );
    } finally {
      setDownloadingStatement(false);
    }
  };

  const handleVerifyCourseRegistration = async () => {
    if (verifyingRegistration) return;
    setVerifyingRegistration(true);
    try {
      const [eligibilityOutcome, unitsOutcome] = await Promise.allSettled([
        fetch(`/api/sis/students/${encodeURIComponent(studentId)}/registration-check`, {
          method: 'POST',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        }).then(async (res) => {
          const payload = (await res.json().catch(() => ({}))) as {
            success?: boolean;
            data?: RegistrationEligibilityCheckResult;
            error?: string;
          };
          if (!res.ok || !payload.success || !payload.data) {
            throw new Error(
              payload.error || 'Unable to verify academic registration eligibility.'
            );
          }
          return payload.data;
        }),
        getMyRegisteredUnits(),
      ]);

      const eligibility =
        eligibilityOutcome.status === 'fulfilled' ? eligibilityOutcome.value : null;
      const unitsData = unitsOutcome.status === 'fulfilled' ? unitsOutcome.value : null;

      if (!eligibility && !unitsData) {
        const message =
          eligibilityOutcome.status === 'rejected'
            ? eligibilityOutcome.reason instanceof Error
              ? eligibilityOutcome.reason.message
              : 'Course registration verification failed.'
            : 'Unable to verify course registration status.';
        setVerification({
          checkedAt: new Date().toISOString(),
          eligibility: null,
          unitsData: null,
          error: message,
        });
        onNotify('err', message);
        return;
      }

      setVerification({
        checkedAt: new Date().toISOString(),
        eligibility,
        unitsData,
        error:
          eligibilityOutcome.status === 'rejected' && eligibilityOutcome.reason instanceof Error
            ? eligibilityOutcome.reason.message
            : null,
      });

      const approvedCount = (unitsData?.registrations ?? []).filter(
        (reg) => reg.approvalStatus === 'APPROVED'
      ).length;

      if (eligibility && !eligibility.eligible) {
        onNotify(
          'err',
          eligibility.blockers[0] ||
            'Registration verification flagged an administrative or fee clearance hold.'
        );
      } else {
        onNotify(
          'ok',
          approvedCount > 0
            ? `Course registration verified: ${approvedCount} approved term record(s) confirmed.`
            : 'Registration eligibility verified cleanly with Academic Registry & Finance.'
        );
      }
    } finally {
      setVerifyingRegistration(false);
    }
  };

  const approvedRegistrations = (verification?.unitsData?.registrations ?? []).filter(
    (reg) => reg.approvalStatus === 'APPROVED'
  );
  const pendingRegistrations = (verification?.unitsData?.registrations ?? []).filter(
    (reg) => reg.approvalStatus === 'PENDING'
  );
  const approvedUnitsCount = approvedRegistrations.reduce(
    (sum, reg) => sum + reg.units.length,
    0
  );
  const approvedCreditsCount = approvedRegistrations.reduce(
    (sum, reg) => sum + reg.totalCredits,
    0
  );

  const handleDownloadRegistrationPdf = () => {
    if (!verification?.unitsData) return;
    try {
      const filename = downloadOfficialRegistrationPdf(verification.unitsData);
      onNotify('ok', `Official course registration confirmation downloaded (${filename}).`);
    } catch (err) {
      onNotify(
        'err',
        err instanceof Error
          ? err.message
          : 'Unable to download official course registration PDF.'
      );
    }
  };

  return (
    <section
      aria-label="Frequent student operations toolbar"
      className="portal-panel bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl px-4 py-3.5 space-y-3"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-[#102D50] dark:text-white tracking-tight">
            Quick Action Toolbar
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5 truncate">
            {registrationNumber}
            <span aria-hidden="true"> · </span>
            <span>Balance KES {Math.max(0, feeBalance).toLocaleString()}</span>
            {verification && (
              <>
                <span aria-hidden="true"> · </span>
                <span>
                  Checked {new Date(verification.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            )}
          </p>
        </div>

        <div
          role="toolbar"
          aria-label="Frequent student operations"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => void handleDownloadFeeStatement()}
            disabled={downloadingStatement}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40"
          >
            {downloadingStatement ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Download size={14} aria-hidden="true" />
            )}
            <span>{downloadingStatement ? 'Preparing Statement...' : 'Download Fee Statement'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadTranscriptPdf()}
            disabled={downloadingTranscript}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#102D50] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-[#1769AA]/60 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40"
          >
            {downloadingTranscript ? (
              <Loader2 size={14} className="animate-spin text-[#1769AA]" aria-hidden="true" />
            ) : (
              <FileText size={14} className="text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
            )}
            <span>{downloadingTranscript ? 'Exporting PDF...' : 'Transcript PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleVerifyCourseRegistration()}
            disabled={verifyingRegistration}
            aria-expanded={Boolean(verification)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40 ${
              verification
                ? 'border-[#1769AA] bg-[#eef4fd] dark:bg-blue-950/50 text-[#102D50] dark:text-blue-200'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#102D50] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-[#1769AA]/60'
            }`}
          >
            {verifyingRegistration ? (
              <Loader2 size={14} className="animate-spin text-[#1769AA]" aria-hidden="true" />
            ) : (
              <ShieldCheck size={14} className="text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
            )}
            <span>
              {verifyingRegistration ? 'Verifying Registry...' : 'Verify Course Registration'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('fees-statement')}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40"
          >
            <FileText size={14} className="text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
            <span>Fee Ledger &amp; Invoices</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('fees-pay')}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40"
          >
            <CreditCard size={14} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Pay Fees</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('exams-clearance')}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40"
          >
            <FileCheck2 size={14} className="text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
            <span>Exam Permit</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('student-id')}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40"
          >
            <UserRound size={14} className="text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
            <span>Student ID</span>
          </button>
        </div>
      </div>

      {verification && (
        <div
          role="region"
          aria-label="Course registration verification result"
          className="border-t border-slate-200/80 dark:border-slate-800 pt-3 space-y-3 text-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {verification.eligibility?.eligible === false || verification.error ? (
                <AlertTriangle
                  size={16}
                  className="text-amber-600 dark:text-amber-400 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  size={16}
                  className="text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div>
                <strong className="text-slate-900 dark:text-white font-semibold">
                  {verification.eligibility?.eligible === false
                    ? 'Course Registration Verification: Action Required'
                    : verification.error && !verification.eligibility
                    ? 'Verification Warning'
                    : 'Course Registration Verified'}
                </strong>
                <span className="text-slate-500 dark:text-slate-400 ml-2 font-mono text-[11px] tabular-nums">
                  {verification.unitsData?.student?.programmeName || 'Enrolled Programme'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {approvedRegistrations.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadRegistrationPdf}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150"
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Registration PDF</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('course-registration')}
                className="min-h-[34px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors duration-150"
              >
                <span>Manage Units</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setVerification(null)}
                aria-label="Close registration verification summary"
                className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white inline-flex items-center justify-center transition-colors duration-150"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-lg bg-slate-50/70 dark:bg-slate-800/40">
            <div className="px-3.5 py-2.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Academic Standing
              </span>
              <strong className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 block">
                {verification.eligibility?.checks.currentStatus ??
                  verification.unitsData?.student?.studentStatus ??
                  'ACTIVE'}
              </strong>
            </div>
            <div className="px-3.5 py-2.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Approved Units
              </span>
              <strong className="text-xs font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 block">
                {approvedUnitsCount} units · {approvedCreditsCount} Cr
                {pendingRegistrations.length > 0 ? ` (${pendingRegistrations.length} pending)` : ''}
              </strong>
            </div>
            <div className="px-3.5 py-2.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Fee Clearance
              </span>
              <strong
                className={`text-xs font-semibold font-mono tabular-nums mt-0.5 block ${
                  verification.eligibility?.checks.feeCleared === false
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {verification.eligibility
                  ? `${verification.eligibility.checks.feePercentPaid}% paid · ${
                      verification.eligibility.checks.feeCleared ? 'Cleared' : 'Hold (<50%)'
                    }`
                  : feeBalance === 0
                  ? 'Cleared'
                  : `KES ${feeBalance.toLocaleString()} due`}
              </strong>
            </div>
            <div className="px-3.5 py-2.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Library Standing
              </span>
              <strong
                className={`text-xs font-semibold font-mono tabular-nums mt-0.5 block ${
                  verification.eligibility?.checks.libraryClear === false
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {verification.eligibility
                  ? verification.eligibility.checks.libraryClear
                    ? 'Clear (No Holds)'
                    : `${verification.eligibility.checks.overdueLoansCount} overdue`
                  : 'Checked via Registry'}
              </strong>
            </div>
          </div>

          {verification.eligibility && verification.eligibility.blockers.length > 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              {verification.eligibility.blockers.map((blocker) => (
                <p key={blocker}>{blocker}</p>
              ))}
            </div>
          )}

          {verification.error && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              {verification.error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
