import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import ReportExportActions from '../../shared/components/ReportExportActions';

interface WorkspaceData {
  viewerRole?: string;
  totalPendingApprovals: number;
  pendingApprovals: {
    feeStructures: number;
    instalmentPlans: number;
    bursaries: number;
    refunds: number;
    reversals: number;
    bankVerifications: number;
  };
  todayCashIn: number;
  todayCashOut: number;
  ytdNetCollections: number;
  totalOutstanding: number;
  activeSponsorsCount: number;
  recentActivities: {
    id: string;
    actorName: string;
    actorRole: string;
    action: string;
    detail: string;
    studentRegNo?: string;
    createdAt: string;
  }[];
  channelCapabilities?: {
    mpesaMode: string;
    airtelDirectPushConfigured: boolean;
    cardGatewayConfigured: boolean;
  };
}

interface StudentSearchRow {
  studentId: string;
  studentRegNo: string;
  studentName: string;
  programme: string;
  termLabel: string;
  totalBilled: number;
  totalVerifiedPaid: number;
  outstandingBalance: number;
  unappliedPaymentAmount: number;
}

function formatKes(amount: number): string {
  return `KES ${Number(amount || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`;
}

export function FinanceWorkspaceSummary() {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState<StudentSearchRow[]>([]);
  const [searching, setSearching] = useState(false);

  const loadWorkspace = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/finance-management/workspace', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Unable to load consolidated finance workspace.');
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace summary.');
    } finally {
      setLoading(false);
    }
  };

  const searchStudents = async (q: string) => {
    setSearching(true);
    try {
      const res = await fetch(
        `/api/finance-management/students/search?q=${encodeURIComponent(q)}`,
        { credentials: 'include' }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        setStudents(Array.isArray(json.data?.students) ? json.data.students : []);
      }
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    void loadWorkspace();
    void searchStudents('');
  }, []);

  return (
    <section className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
            Consolidated Finance Controls
          </span>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Finance Officer &amp; Manager Workspace
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Live verified ledger balances, segregation-of-duties queues, and audited finance actions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <ReportExportActions
              pdfLabel="Export PDF"
              printLabel="Print"
              fileName="Consolidated-Finance-Summary"
              getPdfOptions={() => ({
                title: 'Consolidated Finance Summary',
                subtitle: 'Verified ledger balances, approval queues, and student receivables',
                generatedBy: data.viewerRole || 'Finance Office',
                kpis: [
                  { label: 'Verified Cash In (Today)', value: formatKes(data.todayCashIn), hint: `Out: ${formatKes(data.todayCashOut)}` },
                  { label: 'YTD Net Collections', value: formatKes(data.ytdNetCollections) },
                  { label: 'Outstanding Receivables', value: formatKes(data.totalOutstanding) },
                  { label: 'Pending Approvals', value: String(data.totalPendingApprovals) },
                ],
                sections: [
                  {
                    title: 'Approval Queue Breakdown',
                    columns: [
                      { header: 'Queue Category', width: 2.5 },
                      { header: 'Pending Count', width: 1, align: 'right' },
                    ],
                    rows: [
                      ['Fee Structures', data.pendingApprovals.feeStructures],
                      ['Instalment Plans', data.pendingApprovals.instalmentPlans],
                      ['Bursaries & Scholarships', data.pendingApprovals.bursaries],
                      ['Refund Requests', data.pendingApprovals.refunds],
                      ['Payment Reversals', data.pendingApprovals.reversals],
                      ['Bank / Manual Verifications', data.pendingApprovals.bankVerifications],
                    ],
                  },
                  {
                    title: 'Student Fee Accounts',
                    columns: [
                      { header: 'Reg No', width: 1.3 },
                      { header: 'Student', width: 2 },
                      { header: 'Billed', width: 1.1, align: 'right' },
                      { header: 'Verified Paid', width: 1.1, align: 'right' },
                      { header: 'Balance', width: 1.1, align: 'right' },
                    ],
                    rows: students.map((s) => [
                      s.studentRegNo,
                      s.studentName,
                      formatKes(s.totalBilled),
                      formatKes(s.totalVerifiedPaid),
                      formatKes(s.outstandingBalance),
                    ]),
                    emptyMessage: 'No student fee accounts matched the current filter.',
                  },
                  {
                    title: 'Recent Audited Finance Activities',
                    columns: [
                      { header: 'Action', width: 1.3 },
                      { header: 'Detail', width: 2.6 },
                      { header: 'Actor', width: 1.3 },
                    ],
                    rows: data.recentActivities.slice(0, 20).map((act) => [
                      act.action,
                      act.detail,
                      `${act.actorName} (${act.actorRole})`,
                    ]),
                    emptyMessage: 'No finance audit events recorded yet.',
                  },
                ],
              })}
            />
          )}
          <button
            type="button"
            onClick={() => void loadWorkspace()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 print:hidden"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            Refresh Workspace
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 text-xs flex items-start gap-2">
          <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 border-t-4 border-t-emerald-600 rounded-2xl p-4">
              <div className="text-xs font-semibold text-slate-500">Verified Cash In (Today)</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">{formatKes(data.todayCashIn)}</div>
              <div className="text-[11px] text-slate-500 mt-1">Cash Out: {formatKes(data.todayCashOut)}</div>
            </div>
            <div className="bg-white border border-slate-200 border-t-4 border-t-blue-700 rounded-2xl p-4">
              <div className="text-xs font-semibold text-slate-500">YTD Net Collections</div>
              <div className="text-xl font-bold text-blue-900 mt-1">{formatKes(data.ytdNetCollections)}</div>
              <div className="text-[11px] text-slate-500 mt-1">Excludes unverified &amp; bursaries</div>
            </div>
            <div className="bg-white border border-slate-200 border-t-4 border-t-amber-600 rounded-2xl p-4">
              <div className="text-xs font-semibold text-slate-500">Outstanding Receivables</div>
              <div className="text-xl font-bold text-amber-700 mt-1">{formatKes(data.totalOutstanding)}</div>
              <div className="text-[11px] text-slate-500 mt-1">Active Sponsors: {data.activeSponsorsCount}</div>
            </div>
            <div className="bg-white border border-slate-200 border-t-4 border-t-slate-900 rounded-2xl p-4">
              <div className="text-xs font-semibold text-slate-500">Pending Approvals</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{data.totalPendingApprovals}</div>
              <div className="text-[11px] text-slate-500 mt-1">
                Role: {data.viewerRole || 'Finance Staff'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck size={16} className="text-blue-700" aria-hidden="true" />
                Approval Queue Breakdown
              </div>
              <dl className="space-y-2 text-xs">
                {[
                  ['Fee Structures', data.pendingApprovals.feeStructures],
                  ['Instalment Plans', data.pendingApprovals.instalmentPlans],
                  ['Bursaries & Scholarships', data.pendingApprovals.bursaries],
                  ['Refund Requests', data.pendingApprovals.refunds],
                  ['Payment Reversals', data.pendingApprovals.reversals],
                  ['Bank/Manual Verifications', data.pendingApprovals.bankVerifications],
                ].map(([label, count]) => (
                  <div key={String(label)} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-b-0">
                    <dt className="text-slate-600">{label}</dt>
                    <dd className="font-bold text-slate-900">{String(count)}</dd>
                  </div>
                ))}
              </dl>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
                <Wallet size={13} aria-hidden="true" />
                M-Pesa Mode: <span className="font-semibold text-slate-800">{data.channelCapabilities?.mpesaMode || 'UNCONFIGURED'}</span>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-sm font-bold text-slate-900">Student Fee Account Search</div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void searchStudents(query);
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-2.5 text-slate-400" aria-hidden="true" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Reg No, name, programme..."
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-bold hover:bg-blue-800"
                  >
                    Search
                  </button>
                </form>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Reg No</th>
                      <th className="py-2 pr-3 font-semibold">Student</th>
                      <th className="py-2 pr-3 font-semibold text-right">Billed</th>
                      <th className="py-2 pr-3 font-semibold text-right">Verified Paid</th>
                      <th className="py-2 font-semibold text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          No matching student fee accounts found.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => (
                        <tr key={s.studentRegNo} className="border-b border-slate-100 last:border-b-0">
                          <td className="py-2 pr-3 font-mono font-semibold text-slate-900">{s.studentRegNo}</td>
                          <td className="py-2 pr-3 text-slate-700">{s.studentName}</td>
                          <td className="py-2 pr-3 text-right text-slate-700">{formatKes(s.totalBilled)}</td>
                          <td className="py-2 pr-3 text-right text-emerald-700 font-medium">{formatKes(s.totalVerifiedPaid)}</td>
                          <td className="py-2 text-right font-bold text-slate-900">{formatKes(s.outstandingBalance)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CheckCircle2 size={16} className="text-emerald-700" aria-hidden="true" />
              Recent Audited Finance Activities
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {data.recentActivities.length === 0 ? (
                <p className="text-xs text-slate-500">No finance audit events recorded yet.</p>
              ) : (
                data.recentActivities.map((act) => (
                  <div key={act.id} className="border border-slate-100 rounded-xl p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">{act.action}</span>
                      {act.studentRegNo && (
                        <span className="ml-2 font-mono text-[11px] text-blue-700">{act.studentRegNo}</span>
                      )}
                      <p className="text-slate-600 mt-0.5">{act.detail}</p>
                    </div>
                    <div className="text-[11px] text-slate-500 whitespace-nowrap">
                      {act.actorName} ({act.actorRole})
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
