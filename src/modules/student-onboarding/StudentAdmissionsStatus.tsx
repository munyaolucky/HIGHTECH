import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, GraduationCap, Loader2 } from 'lucide-react';

interface EnrolmentMilestone {
  key: string;
  label: string;
  completed: boolean;
  date: string | null;
}

interface AdmissionsStatusPayload {
  hasRegistrationRecord: boolean;
  status: string;
  registrationNumber: string | null;
  programmeName?: string | null;
  campusName?: string | null;
  intakeName?: string | null;
  isOfficiallyEnrolled: boolean;
  studentSafeNotice: string | null;
  requiredDocumentsVerified?: number;
  requiredDocumentsTotal?: number;
  milestones: EnrolmentMilestone[];
}

export default function StudentAdmissionsStatus() {
  const [data, setData] = useState<AdmissionsStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/student-admissions-status/me', { credentials: 'include' })
      .then((res) => res.json().catch(() => null).then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok && json?.success) {
          setData(json.data);
        } else {
          setError(json?.error || 'Unable to load enrolment status.');
        }
      })
      .catch(() => {
        if (active) setError('Unable to reach enrolment status service.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500 flex items-center gap-2">
        <Loader2 size={15} className="animate-spin text-[#123b68]" /> Loading admission &amp; enrolment status...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-[#B83232] flex items-center gap-2">
        <AlertCircle size={15} /> {error || 'Status unavailable.'}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[#102D50]">
            <GraduationCap size={18} className="text-[#123b68]" />
            <h3 className="text-sm font-bold">Admission &amp; Enrolment Status</h3>
          </div>
          {data.programmeName && (
            <p className="mt-0.5 text-xs text-slate-600">
              {data.programmeName}
              {data.campusName ? ` · ${data.campusName}` : ''}
              {data.intakeName ? ` · ${data.intakeName}` : ''}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {data.registrationNumber && (
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-bold text-[#102D50]">
              {data.registrationNumber}
            </span>
          )}
          <span
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
              data.isOfficiallyEnrolled
                ? 'bg-emerald-100 text-emerald-800'
                : data.status === 'CANCELLED'
                ? 'bg-red-100 text-[#B83232]'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {data.isOfficiallyEnrolled ? 'Officially Enrolled' : data.status.replaceAll('_', ' ')}
          </span>
        </div>
      </div>

      {data.studentSafeNotice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Action Note:</strong> {data.studentSafeNotice}
        </div>
      )}

      {data.milestones.length > 0 && (
        <ol className="space-y-2.5 text-xs">
          {data.milestones.map((m) => (
            <li
              key={m.key}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
            >
              <span className="flex items-center gap-2 font-semibold text-slate-800">
                {m.completed ? (
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                ) : (
                  <Clock size={15} className="text-slate-400 shrink-0" />
                )}
                {m.label}
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {m.date ? new Date(m.date).toLocaleDateString() : 'Pending'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
