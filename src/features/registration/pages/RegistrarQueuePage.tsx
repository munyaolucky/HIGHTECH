import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  RefreshCw,
  Search,
} from 'lucide-react';
import { portalApiJson } from '../../../lib/portalApi';
import {
  PHASE5_STATUS_STYLES,
  type Phase5RegistrationStatus,
  type RegistrarQueueItem,
} from '../types/registration.types';

export interface RegistrarQueuePageProps {
  onSelectRegistration: (id: string) => void;
  defaultCategory?: 'STUDENT' | 'ALL';
}

const STATUS_FILTERS: Array<{ value: 'ALL' | Phase5RegistrationStatus; label: string }> = [
  { value: 'ALL', label: 'All Reviewable' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'CHANGES_REQUESTED', label: 'Returned' },
  { value: 'APPROVED', label: 'Approved' },
];

export default function RegistrarQueuePage({
  onSelectRegistration,
  defaultCategory = 'STUDENT',
}: RegistrarQueuePageProps) {
  const [items, setItems] = useState<RegistrarQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Phase5RegistrationStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'STUDENT' | 'ALL'>(defaultCategory);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.set('category', categoryFilter);
    if (statusFilter !== 'ALL') {
      params.set('status', statusFilter);
    }
    if (search.trim()) {
      params.set('search', search.trim());
    }
    const res = await portalApiJson<RegistrarQueueItem[]>(
      `/api/registrations/queue?${params.toString()}`
    );
    if (res.ok && Array.isArray(res.data)) {
      setItems(res.data);
    } else {
      setItems([]);
      setError(res.error ?? 'Unable to load the registration review queue.');
    }
    setLoading(false);
  }, [categoryFilter, statusFilter, search]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-base font-extrabold text-[#102D50] dark:text-white flex items-center gap-2">
            <ClipboardCheck size={18} className="text-emerald-700 dark:text-emerald-400" />
            <span>Registrar Registration Review Queue</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Review submitted applications, verify supporting documents, return for corrections, or approve to issue an official registration number.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-1 text-xs">
            <button
              type="button"
              onClick={() => setCategoryFilter('STUDENT')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                categoryFilter === 'STUDENT'
                  ? 'bg-[#047857] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Students
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                categoryFilter === 'ALL'
                  ? 'bg-[#047857] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All Categories
            </button>
          </div>
          <button
            type="button"
            onClick={() => void loadQueue()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center gap-3 justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ref #, programme, email..."
            aria-label="Search registration queue"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                statusFilter === filter.value
                  ? 'border-[#047857] bg-[#047857] text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="m-5 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading registration review queue...
        </div>
      ) : items.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
          No registrations match your current filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 uppercase tracking-wide text-[11px]">
              <tr>
                <th className="px-4 py-3 font-semibold">Applicant</th>
                <th className="px-4 py-3 font-semibold">Reference / Reg #</th>
                <th className="px-4 py-3 font-semibold">Programme</th>
                <th className="px-4 py-3 font-semibold">Campus / Intake</th>
                <th className="px-4 py-3 font-semibold">Documents</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Submitted</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item) => {
                const badge = PHASE5_STATUS_STYLES[item.status];
                const allDocsVerified =
                  item.documentsTotal > 0 && item.documentsVerified === item.documentsTotal;
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{item.applicantName}</span>
                        {item.duplicateFlag && (
                          <span
                            title="Potential duplicate identity flagged"
                            className="rounded bg-amber-100 dark:bg-amber-950/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300"
                          >
                            Duplicate
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <div className="text-slate-700 dark:text-slate-200 font-semibold">
                        {item.registrationNumber ?? item.applicationNumber}
                      </div>
                      {item.registrationNumber && (
                        <div className="text-[10px] text-emerald-700 dark:text-emerald-400">
                          Number issued
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                      {item.programmeName ?? item.category}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800 dark:text-slate-200">{item.campusName}</div>
                      {item.intakeName && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.intakeName}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.documentsTotal === 0 ? (
                        <span className="text-slate-400">None attached</span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            allDocsVerified
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {allDocsVerified ? (
                            <CheckCircle2 size={13} />
                          ) : (
                            <AlertTriangle size={13} />
                          )}
                          <span>
                            {item.documentsVerified}/{item.documentsTotal} verified
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.submittedAt ? item.submittedAt.slice(0, 10) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectRegistration(item.id)}
                        className="rounded-lg bg-[#092c60] hover:bg-[#1769AA] dark:bg-emerald-700 dark:hover:bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors"
                      >
                        Review
                      </button>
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
