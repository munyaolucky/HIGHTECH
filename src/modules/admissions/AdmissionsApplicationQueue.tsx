import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, X } from 'lucide-react';

export interface QueueApplicationItem {
  id: string;
  applicationNumber: string;
  applicantName: string;
  email: string;
  phone: string;
  nationalIdOrIndex: string;
  programmeCode?: string;
  programmeName: string;
  departmentName?: string;
  campusName: string;
  intakeName: string;
  studyMode: string;
  meanGrade: string;
  status: string;
  documents?: { name: string; status: string }[];
  submittedAt: string;
}

interface QueueResponse {
  items: QueueApplicationItem[];
  total: number;
  page: number;
  totalPages: number;
  summary: {
    total: number;
    submittedOrReview: number;
    documentsRequired: number;
    offersAndAccepted: number;
    registered: number;
  };
}

export default function AdmissionsApplicationQueue() {
  const [data, setData] = useState<QueueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [selected, setSelected] = useState<QueueApplicationItem | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const sp = new URLSearchParams();
      if (search.trim()) sp.set('q', search.trim());
      if (status !== 'ALL') sp.set('status', status);
      const res = await fetch(`/api/admissions/applications?${sp.toString()}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: QueueResponse;
        error?: string;
      } | null;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Failed to load queue (${res.status}).`);
      }
      setData(json.data as QueueResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admissions queue.');
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    load();
  }, [load]);

  const items = data?.items ?? [];

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#102D50] dark:text-white">
            Admissions Application Queue
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Online applications linked directly to canonical programme codes and departments.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-xs font-bold text-[#102D50] dark:text-slate-100 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {data?.summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3">
            <div className="text-slate-500">Total</div>
            <div className="text-lg font-extrabold text-[#102D50] dark:text-white tabular-nums">
              {data.summary.total}
            </div>
          </div>
          <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3">
            <div className="text-slate-500">Submitted / Review</div>
            <div className="text-lg font-extrabold text-[#1769AA] dark:text-sky-400 tabular-nums">
              {data.summary.submittedOrReview}
            </div>
          </div>
          <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3">
            <div className="text-slate-500">Offers / Accepted</div>
            <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {data.summary.offersAndAccepted}
            </div>
          </div>
          <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3">
            <div className="text-slate-500">Registered</div>
            <div className="text-lg font-extrabold text-[#102D50] dark:text-white tabular-nums">
              {data.summary.registered}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, applicant, programme code, or department..."
            className="min-h-[40px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 text-xs text-[#102D50] dark:text-slate-100"
          />
        </div>
        <select
          aria-label="Filter applications by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-semibold text-[#102D50] dark:text-slate-100"
        >
          <option value="ALL">All Statuses</option>
          <option value="SUBMITTED">SUBMITTED</option>
          <option value="UNDER_REVIEW">UNDER_REVIEW</option>
          <option value="DOCUMENTS_REQUIRED">DOCUMENTS_REQUIRED</option>
          <option value="APPROVED">APPROVED</option>
          <option value="OFFER_SENT">OFFER_SENT</option>
          <option value="OFFER_ACCEPTED">OFFER_ACCEPTED</option>
          <option value="REGISTERED">REGISTERED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs font-semibold text-[#B83232] dark:text-red-300"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500">Loading applications...</div>
      ) : items.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500">
          No applications matched the current filters.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 pr-3 font-bold">Reference</th>
                <th className="py-2.5 pr-3 font-bold">Applicant</th>
                <th className="py-2.5 pr-3 font-bold">Programme</th>
                <th className="py-2.5 pr-3 font-bold">Campus / Intake</th>
                <th className="py-2.5 pr-3 font-bold">Status</th>
                <th className="py-2.5 font-bold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 font-mono font-bold text-[#1769AA] dark:text-sky-400">
                    {app.applicationNumber}
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-[#102D50] dark:text-white">{app.applicantName}</div>
                    <div className="text-[11px] text-slate-500">{app.email}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-[#102D50] dark:text-slate-100">
                      {app.programmeCode ? `${app.programmeCode} · ` : ''}
                      {app.programmeName}
                    </div>
                    {app.departmentName && (
                      <div className="text-[11px] text-slate-500">{app.departmentName}</div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                    <div>{app.campusName}</div>
                    <div className="text-[11px] text-slate-500">{app.intakeName}</div>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-slate-700 dark:text-slate-200">
                    {app.status}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(app)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-[#102D50] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Application details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="font-mono text-[11px] font-bold text-[#1769AA]">
                  {selected.applicationNumber}
                </div>
                <h3 className="text-base font-extrabold text-[#102D50] dark:text-white">
                  {selected.applicantName}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close application details"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-slate-700 dark:text-slate-300">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="font-semibold break-all">{selected.email}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-semibold">{selected.phone}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Programme</dt>
                <dd className="font-bold text-[#102D50] dark:text-white">
                  {selected.programmeCode ? `${selected.programmeCode} — ` : ''}
                  {selected.programmeName}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Department</dt>
                <dd className="font-semibold">{selected.departmentName || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">KCSE Grade</dt>
                <dd className="font-semibold">{selected.meanGrade}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Campus</dt>
                <dd className="font-semibold">{selected.campusName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Study Mode</dt>
                <dd className="font-semibold">{selected.studyMode}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </section>
  );
}
