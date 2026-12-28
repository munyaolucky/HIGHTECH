import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';

interface DashboardDocumentRow {
  id: string;
  source: 'ONBOARDING' | 'DMS';
  applicationId: string | null;
  documentType: string;
  title: string;
  fileName: string;
  studentName: string;
  studentRegNo: string | null;
  status: string;
  version: number;
  scanStatus: 'VERIFIED_CLEAN' | 'QUARANTINED';
  feedback: string | null;
  uploadedAt: string;
  updatedAt: string;
}

interface OnboardingDashboardPayload {
  summary: {
    total: number;
    awaitingReview: number;
    approved: number;
    correctionsRequired: number;
    rejected: number;
    quarantined: number;
  };
  recentDocuments: DashboardDocumentRow[];
  correctionDocuments: DashboardDocumentRow[];
  generatedAt: string;
}

function statusBadge(status: string): string {
  switch (status) {
    case 'VERIFIED':
    case 'APPROVED':
    case 'ISSUED':
      return 'bg-emerald-100 text-emerald-800';
    case 'CHANGES_REQUESTED':
    case 'CHANGES_REQUIRED':
    case 'REQUIRES_CORRECTION':
      return 'bg-amber-100 text-amber-900 border border-amber-300';
    case 'REJECTED':
      return 'bg-red-100 text-red-800';
    case 'UNDER_REVIEW':
    case 'UNDER_VERIFICATION':
      return 'bg-blue-100 text-blue-800';
    default:
      return 'bg-slate-100 text-slate-700';
  }
}

function formatDate(value?: string | null): string {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function AdmissionsOnboardingDashboard({
  onOpenVerificationQueue,
}: {
  onOpenVerificationQueue?: () => void;
}) {
  const [data, setData] = useState<OnboardingDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admissions/onboarding-dashboard', {
        credentials: 'include',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to load onboarding dashboard.');
      }
      setData(json.data as OnboardingDashboardPayload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load onboarding dashboard.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const summary = data?.summary ?? {
    total: 0,
    awaitingReview: 0,
    approved: 0,
    correctionsRequired: 0,
    rejected: 0,
    quarantined: 0,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1769AA]">
            HIGHTECH INTERNATIONAL COLLEGE · Admissions Overview
          </p>
          <h2 className="mt-0.5 text-lg font-extrabold text-[#102D50]">
            Student Onboarding &amp; Document Completeness
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Live status across student admission uploads, pending reviews, and correction requests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenVerificationQueue && (
            <button
              type="button"
              onClick={onOpenVerificationQueue}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3 py-2 text-xs font-semibold text-white hover:bg-[#102D50]"
            >
              <ClipboardList size={14} />
              <span>Open Verification Queue</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Documents', value: summary.total, color: 'text-[#102D50]' },
          { label: 'Awaiting Review', value: summary.awaitingReview, color: 'text-blue-700' },
          { label: 'Approved / Verified', value: summary.approved, color: 'text-emerald-700' },
          { label: 'Corrections Required', value: summary.correctionsRequired, color: 'text-amber-700' },
          { label: 'Rejected (Final)', value: summary.rejected, color: 'text-red-700' },
          { label: 'Quarantined', value: summary.quarantined, color: 'text-rose-800' },
        ].map((metric) => (
          <div key={metric.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-medium text-slate-500">{metric.label}</div>
            <div className={`mt-1 text-2xl font-extrabold font-mono tabular-nums ${metric.color}`}>
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {/* Students Requiring Corrections */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-amber-50/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-700" />
            <h3 className="text-xs font-extrabold text-amber-950">
              Students Requiring Corrections
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-amber-800 tabular-nums">
            {data?.correctionDocuments.length ?? 0} open
          </span>
        </div>

        {loading && !data ? (
          <p className="p-6 text-xs text-slate-500">Loading correction requests...</p>
        ) : !data?.correctionDocuments.length ? (
          <div className="p-6 flex items-center gap-2 text-xs text-emerald-700">
            <CheckCircle2 size={15} />
            <span>No admission documents are currently awaiting student corrections.</span>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.correctionDocuments.map((row) => (
              <li key={row.id} className="p-4 flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{row.studentName}</span>
                    {row.studentRegNo && (
                      <span className="font-mono text-[11px] font-semibold text-[#1769AA]">
                        {row.studentRegNo}
                      </span>
                    )}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                      v{row.version}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {row.title} — {row.fileName}
                  </p>
                  {row.feedback && (
                    <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      Feedback: {row.feedback}
                    </p>
                  )}
                </div>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {formatDate(row.updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recently Uploaded Documents */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <h3 className="text-xs font-extrabold text-[#102D50]">
            Recently Uploaded Documents
          </h3>
          {data?.generatedAt && (
            <span className="text-[11px] text-slate-500">
              Updated {formatDate(data.generatedAt)}
            </span>
          )}
        </div>

        {loading && !data ? (
          <p className="p-6 text-xs text-slate-500">Loading recent admission documents...</p>
        ) : !data?.recentDocuments.length ? (
          <p className="p-6 text-xs text-slate-500">
            No admission documents have been submitted yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Document</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Version</th>
                  <th className="px-4 py-3 font-semibold">File Check</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentDocuments.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{row.title}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[240px]">
                        {row.fileName}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{row.studentName}</div>
                      <div className="text-[11px] font-mono text-[#1769AA]">
                        {row.studentRegNo || 'Pending REG NO'}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">v{row.version}</td>
                    <td className="px-4 py-3">
                      {row.scanStatus === 'QUARANTINED' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-800">
                          <ShieldAlert size={11} />
                          Quarantined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 size={11} />
                          Clean
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(row.status)}`}>
                        {row.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDate(row.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
