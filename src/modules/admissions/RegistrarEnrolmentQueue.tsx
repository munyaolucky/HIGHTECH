import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

interface EnrolmentReadiness {
  readyForAdmissionsVerification: boolean;
  readyForRegistrarApproval: boolean;
  requiredDocumentsTotal: number;
  requiredDocumentsVerified: number;
  blockers: Array<{ code: string; message: string }>;
}

interface QueueRecord {
  id: string;
  applicationNumber: string;
  studentName: string;
  studentEmail: string;
  registrationNumber: string;
  programmeName: string;
  campusName: string;
  intakeName: string;
  status: string;
  profileSubmittedAt: string | null;
  admissionsVerifiedAt: string | null;
  enrolledAt: string | null;
  returnReason: string | null;
  readiness?: EnrolmentReadiness;
}

export interface RegistrarEnrolmentQueueProps {
  mode: 'admissions' | 'registrar';
}

export default function RegistrarEnrolmentQueue({ mode }: RegistrarEnrolmentQueueProps) {
  const [records, setRecords] = useState<QueueRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    const url =
      mode === 'registrar'
        ? '/api/student-enrolment/registrar/queue'
        : '/api/student-enrolment/admissions/queue';
    try {
      const res = await fetch(url, { credentials: 'include' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to load enrolment queue.');
      }
      setRecords(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load queue.');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleInvite = async (record: QueueRecord) => {
    setBusyId(record.id);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(
        `/api/student-activation/registrations/${encodeURIComponent(record.id)}/invite`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ expiryHours: 48 }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to issue portal invitation.');
      }
      setNotice(
        json.data?.emailSent
          ? `Portal activation invitation emailed to ${record.studentEmail}.`
          : `Portal activation invitation created for ${record.registrationNumber} (email delivery skipped because SMTP is not configured).`
      );
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invitation failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdmissionsVerify = async (record: QueueRecord) => {
    setBusyId(record.id);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(
        `/api/student-enrolment/admissions/${encodeURIComponent(record.id)}/verify`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ note: 'Verified ready for Registrar enrolment.' }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Verification failed.');
      }
      setNotice(`${record.registrationNumber} verified and forwarded to the Academic Registrar.`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRegistrarDecision = async (
    record: QueueRecord,
    decision: 'APPROVE' | 'RETURN' | 'CANCEL'
  ) => {
    setBusyId(record.id);
    setNotice(null);
    setError(null);
    const reason =
      decision === 'APPROVE'
        ? 'Approved for official enrolment.'
        : decision === 'RETURN'
        ? 'Returned for profile or document correction.'
        : 'Registration cancelled by Office of the Academic Registrar.';
    try {
      const res = await fetch(
        `/api/student-enrolment/registrar/${encodeURIComponent(record.id)}/decision`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision, reason }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Decision ${decision} failed.`);
      }
      setNotice(`Enrolment decision (${decision}) applied to ${record.registrationNumber}.`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enrolment decision failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#102D50]">
            {mode === 'registrar'
              ? 'Registrar Final Enrolment Approval Queue'
              : 'Registration Lifecycle & Portal Activation Queue'}
          </h3>
          <p className="text-xs text-slate-500">
            {mode === 'registrar'
              ? 'Final enrolment requires activated portal, submitted profile, verified required documents, and Admissions verification.'
              : 'Issue hashed expiring activation links and verify onboarding readiness before Registrar approval.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadQueue()}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Refresh
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
        >
          <CheckCircle2 size={15} /> {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#B83232]"
        >
          <AlertCircle size={15} /> {error}
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-xs text-slate-500">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#123b68]" />
          Loading queue...
        </div>
      ) : records.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-500">
          No registration lifecycle records are currently in this queue.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Reg Number</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Programme / Intake</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Docs</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((rec) => {
                const blockers = rec.readiness?.blockers ?? [];
                return (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-[#123b68]">
                      {rec.registrationNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{rec.studentName}</div>
                      <div className="text-[11px] text-slate-500">{rec.studentEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{rec.programmeName}</div>
                      <div className="text-[11px] text-slate-500">
                        {rec.campusName} · {rec.intakeName}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          rec.status === 'ENROLLED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rec.status === 'CANCELLED'
                            ? 'bg-red-100 text-[#B83232]'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {rec.status.replaceAll('_', ' ')}
                      </span>
                      {blockers.length > 0 && (
                        <div className="mt-1 text-[10px] text-amber-800">
                          {blockers[0].message}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {rec.readiness
                        ? `${rec.readiness.requiredDocumentsVerified}/${rec.readiness.requiredDocumentsTotal}`
                        : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {mode === 'admissions' && rec.status !== 'ENROLLED' && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === rec.id}
                              onClick={() => void handleInvite(rec)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#123b68] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#102D50] disabled:opacity-50"
                            >
                              <Mail size={12} /> Send Invite
                            </button>
                            <button
                              type="button"
                              disabled={
                                busyId === rec.id || !rec.readiness?.readyForAdmissionsVerification
                              }
                              onClick={() => void handleAdmissionsVerify(rec)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                            >
                              <ShieldCheck size={12} /> Verify
                            </button>
                          </>
                        )}
                        {mode === 'registrar' && rec.status !== 'ENROLLED' && (
                          <>
                            <button
                              type="button"
                              disabled={
                                busyId === rec.id || !rec.readiness?.readyForRegistrarApproval
                              }
                              onClick={() => void handleRegistrarDecision(rec, 'APPROVE')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                            >
                              <CheckCircle2 size={12} /> Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyId === rec.id}
                              onClick={() => void handleRegistrarDecision(rec, 'RETURN')}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-40"
                            >
                              <RotateCcw size={12} /> Return
                            </button>
                            <button
                              type="button"
                              disabled={busyId === rec.id}
                              onClick={() => void handleRegistrarDecision(rec, 'CANCEL')}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#B83232] hover:bg-red-100 disabled:opacity-40"
                            >
                              <XCircle size={12} /> Cancel
                            </button>
                          </>
                        )}
                        {rec.status === 'ENROLLED' && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            Enrolled
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
