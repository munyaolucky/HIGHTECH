import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileText,
  History,
  MessageSquareWarning,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { PortalConfirmDialog } from '../../../components/ui/PortalUI';
import { portalApiJson } from '../../../lib/portalApi';
import {
  PHASE5_STATUS_STYLES,
  type RegistrationDetailRecord,
} from '../types/registration.types';

export interface RegistrationReviewPageProps {
  registrationId: string;
  onBack: () => void;
  onUpdated?: (record: RegistrationDetailRecord) => void;
}

export default function RegistrationReviewPage({
  registrationId,
  onBack,
  onUpdated,
}: RegistrationReviewPageProps) {
  const [record, setRecord] = useState<RegistrationDetailRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [remarks, setRemarks] = useState('');
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);

  const loadRecord = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await portalApiJson<RegistrationDetailRecord>(
      `/api/registrations/${encodeURIComponent(registrationId)}`
    );
    if (res.ok && res.data) {
      setRecord(res.data);
    } else {
      setRecord(null);
      setError(res.error ?? 'Unable to load registration record.');
    }
    setLoading(false);
  }, [registrationId]);

  useEffect(() => {
    void loadRecord();
  }, [loadRecord]);

  const applyRecordUpdate = (updated: RegistrationDetailRecord, message: string) => {
    setRecord(updated);
    setNotice(message);
    setError(null);
    onUpdated?.(updated);
  };

  const handleToggleDocument = async (docIndex: number, verified: boolean) => {
    if (!record) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await portalApiJson<RegistrationDetailRecord>(
      `/api/registrations/${encodeURIComponent(record.id)}/verify-document`,
      {
        method: 'POST',
        body: { docIndex, verified },
      }
    );
    setBusy(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Failed to update document verification.');
      return;
    }
    applyRecordUpdate(
      res.data,
      verified ? 'Document marked as verified.' : 'Document verification removed.'
    );
  };

  const handleStartReview = async () => {
    if (!record) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await portalApiJson<RegistrationDetailRecord>(
      `/api/registrations/${encodeURIComponent(record.id)}/start-review`,
      {
        method: 'POST',
        body: { remarks: remarks.trim() || undefined },
      }
    );
    setBusy(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Unable to move registration into review.');
      return;
    }
    applyRecordUpdate(res.data, 'Registration moved to UNDER REVIEW.');
  };

  const handleReturnForCorrection = async () => {
    if (!record) return;
    if (remarks.trim().length < 5) {
      setError('Enter clear remarks (at least 5 characters) before returning for correction.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await portalApiJson<RegistrationDetailRecord>(
      `/api/registrations/${encodeURIComponent(record.id)}/return`,
      {
        method: 'POST',
        body: { remarks: remarks.trim() },
      }
    );
    setBusy(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Unable to return registration for correction.');
      return;
    }
    setRemarks('');
    applyRecordUpdate(res.data, 'Registration returned for correction.');
  };

  const handleReject = async () => {
    if (!record) return;
    if (remarks.trim().length < 5) {
      setError('Enter a clear rejection reason (at least 5 characters) before rejecting.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await portalApiJson<RegistrationDetailRecord>(
      `/api/registrations/${encodeURIComponent(record.id)}/reject`,
      {
        method: 'POST',
        body: { remarks: remarks.trim() },
      }
    );
    setBusy(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Unable to reject registration.');
      return;
    }
    setRemarks('');
    applyRecordUpdate(res.data, 'Registration rejected and logged.');
  };

  const handleConfirmApprove = async () => {
    if (!record) return;
    setConfirmApproveOpen(false);
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await portalApiJson<RegistrationDetailRecord>(
      `/api/registrations/${encodeURIComponent(record.id)}/approve`,
      {
        method: 'POST',
        body: { remarks: remarks.trim() || undefined },
      }
    );
    setBusy(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Unable to approve registration.');
      return;
    }
    setRemarks('');
    applyRecordUpdate(
      res.data,
      res.data.registrationNumber
        ? `Registration approved. Official number issued: ${res.data.registrationNumber}.`
        : 'Registration approved.'
    );
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500 dark:text-slate-400">
        Loading registration record...
      </div>
    );
  }

  if (!record) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
        >
          <ArrowLeft size={14} />
          <span>Back to Queue</span>
        </button>
        <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-xs font-medium text-red-700 dark:text-red-300">
          {error ?? 'Registration record not found.'}
        </div>
      </div>
    );
  }

  const badge = PHASE5_STATUS_STYLES[record.status];
  const unverifiedDocs = record.documents.filter((d) => !d.verified);
  const canDecide = record.status === 'SUBMITTED' || record.status === 'UNDER_REVIEW';
  const studentDocsBlocked = record.category === 'STUDENT' && unverifiedDocs.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <ArrowLeft size={14} />
          <span>Back to Queue</span>
        </button>
        <span
          className={`inline-flex rounded-md border px-2.5 py-1 text-xs font-semibold ${badge.className}`}
        >
          {badge.label}
        </span>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
              {record.fullName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {record.category} ({record.proposedRole}) · {record.campusName}
              {record.departmentName ? ` · ${record.departmentName}` : ''}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Submitted by <strong className="text-slate-700 dark:text-slate-200">{record.createdByName}</strong> ({record.createdByRole})
            </p>
          </div>
          <div className="text-right font-mono">
            <div className="text-[10px] uppercase text-slate-400">Registration Number</div>
            <div className="text-sm font-bold text-[#047857] dark:text-emerald-400">
              {record.registrationNumber ?? 'Pending Approval'}
            </div>
          </div>
        </div>

        {record.duplicateFlag && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Duplicate Identity Alert</div>
              <p className="mt-0.5">{record.duplicateNotes ?? 'Possible matching record found.'}</p>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5">
            <div className="text-[11px] text-slate-400">Contact Details</div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">{record.email}</div>
            <div className="text-slate-600 dark:text-slate-300">{record.phone}</div>
          </div>
          <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5">
            <div className="text-[11px] text-slate-400">Masked Identity &amp; Consent</div>
            <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
              {record.identificationType}: {record.identificationNumberMasked}
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck size={13} />
              <span>{record.odpcConsentAccepted ? 'ODPC Consent Accepted' : 'Consent Pending'}</span>
            </div>
          </div>
          {record.studentDetails && (
            <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5">
              <div className="text-[11px] text-slate-400">Programme &amp; Intake</div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                {record.studentDetails.programme}
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                {record.studentDetails.intake} · {record.studentDetails.studyMode}
              </div>
            </div>
          )}
        </div>

        {/* Supporting Documents Verification */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-[#102D50] dark:text-white flex items-center gap-2">
              <FileCheck2 size={15} className="text-[#1769AA] dark:text-blue-400" />
              <span>Supporting Document Verification</span>
            </h3>
            <span
              className={`text-[11px] font-semibold ${
                studentDocsBlocked
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {record.documents.filter((d) => d.verified).length}/{record.documents.length} Verified
            </span>
          </div>

          {record.documents.length === 0 ? (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              No supporting documents are attached to this registration.
            </div>
          ) : (
            <div className="space-y-2">
              {record.documents.map((doc, idx) => (
                <div
                  key={`${doc.docType}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText size={15} className="text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {doc.docType}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {doc.fileName} · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleDocument(idx, !doc.verified)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                      doc.verified
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <CheckCircle2 size={13} />
                    <span>{doc.verified ? 'Verified (Undo)' : 'Verify Document'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Decision Controls */}
        {canDecide && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
            <label
              htmlFor="phase5-review-remarks"
              className="block text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              Decision Remarks{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                (Mandatory when returning for correction or rejecting)
              </span>
            </label>
            <textarea
              id="phase5-review-remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Document verification notes, correction instructions, or rejection reason..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
            />
            {studentDocsBlocked && (
              <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                Verify all {unverifiedDocs.length} remaining supporting document(s) before approving this student registration.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {record.status === 'SUBMITTED' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStartReview()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
                >
                  <Clock3 size={14} />
                  <span>Start Review</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy || studentDocsBlocked}
                onClick={() => setConfirmApproveOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#047857] hover:bg-emerald-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <CheckCircle2 size={14} />
                <span>Approve Registration</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleReturnForCorrection()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 disabled:opacity-50"
              >
                <MessageSquareWarning size={14} />
                <span>Return for Correction</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleReject()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 disabled:opacity-50"
              >
                <XCircle size={14} />
                <span>Reject</span>
              </button>
            </div>
          </div>
        )}

        {/* Review History */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
          <h3 className="text-xs font-extrabold text-[#102D50] dark:text-white flex items-center gap-2">
            <History size={15} className="text-[#1769AA] dark:text-blue-400" />
            <span>Audit &amp; Review History</span>
          </h3>
          {record.reviewerHistory.length === 0 ? (
            <p className="text-xs text-slate-400">No review actions recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {record.reviewerHistory.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3 py-2 text-xs flex flex-wrap items-start justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-bold text-[#102D50] dark:text-blue-300">
                      {ev.decision}
                    </span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">
                      by {ev.actorName} ({ev.actorRole})
                    </span>
                    {ev.comment && (
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">{ev.comment}</p>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 whitespace-nowrap">
                    {ev.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <PortalConfirmDialog
        isOpen={confirmApproveOpen}
        tone="primary"
        title="Confirm Registration Approval"
        message={`Approve ${record.fullName} (${record.category}) and issue an official institutional registration number? Portal access remains inactive until invitation activation is completed.`}
        confirmLabel="Approve & Issue Number"
        cancelLabel="Cancel"
        onConfirm={() => void handleConfirmApprove()}
        onCancel={() => setConfirmApproveOpen(false)}
      />
    </div>
  );
}
