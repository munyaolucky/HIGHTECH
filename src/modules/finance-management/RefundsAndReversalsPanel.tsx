import React, { useEffect, useState } from 'react';
import { AlertCircle, BookOpen, CheckCircle2, FileBarChart2, RotateCcw } from 'lucide-react';

interface ManagedRefund {
  id: string;
  studentRegNo: string;
  paymentId: string;
  amount: number;
  payoutChannel: string;
  payoutAccountMasked?: string;
  status: string;
  reason: string;
  requestedByName: string;
}

interface PaymentReversal {
  id: string;
  originalReference: string;
  studentRegNo: string;
  amount: number;
  reversalKind: string;
  providerReversalStatus: string;
  status: string;
  reason: string;
}

interface CashbookPayload {
  fromDate: string;
  toDate: string;
  totalCashIn: number;
  totalCashOut: number;
  netCashMovement: number;
  entries: {
    id: string;
    date: string;
    reference: string;
    studentRegNo: string;
    entryType: string;
    cashIn: number;
    cashOut: number;
    runningBalance: number;
  }[];
}

interface CollectionReportPayload {
  fromDate: string;
  toDate: string;
  totalCollected: number;
  totalRefunded: number;
  totalReversed: number;
  netCollections: number;
  totalOutstanding: number;
  byMethod: { method: string; count: number; total: number }[];
  byProgramme: { programme: string; billed: number; collected: number; outstanding: number }[];
}

function fmt(n: number) {
  return `KES ${Number(n || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function RefundsAndReversalsPanel() {
  const [refunds, setRefunds] = useState<ManagedRefund[]>([]);
  const [reversals, setReversals] = useState<PaymentReversal[]>([]);
  const [cashbook, setCashbook] = useState<CashbookPayload | null>(null);
  const [report, setReport] = useState<CollectionReportPayload | null>(null);
  const [fromDate, setFromDate] = useState(() => `${todayIso().slice(0, 4)}-01-01`);
  const [toDate, setToDate] = useState(() => todayIso());
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = async () => {
    try {
      const [rfRes, rvRes, cbRes, rpRes] = await Promise.all([
        fetch('/api/finance-management/refunds', { credentials: 'include' }),
        fetch('/api/finance-management/reversals', { credentials: 'include' }),
        fetch(`/api/finance-management/cashbook?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`, { credentials: 'include' }),
        fetch(`/api/finance-management/reports/collections?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`, { credentials: 'include' }),
      ]);
      const [rfJ, rvJ, cbJ, rpJ] = await Promise.all([
        rfRes.json(),
        rvRes.json(),
        cbRes.json(),
        rpRes.json(),
      ]);
      if (rfRes.ok && rfJ.success) setRefunds(rfJ.data?.refunds ?? []);
      if (rvRes.ok && rvJ.success) setReversals(rvJ.data?.reversals ?? []);
      if (cbRes.ok && cbJ.success) setCashbook(cbJ.data);
      else if (!cbRes.ok) setFeedback({ type: 'err', text: cbJ.error || 'Invalid cashbook date range.' });
      if (rpRes.ok && rpJ.success) setReport(rpJ.data);
      else if (!rpRes.ok) setFeedback({ type: 'err', text: rpJ.error || 'Invalid report date range.' });
    } catch {
      setFeedback({ type: 'err', text: 'Unable to load refunds, cashbook, or collection report.' });
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const actRefund = async (id: string, action: 'APPROVE' | 'MARK_PROCESSING' | 'CONFIRM_SETTLED') => {
    setFeedback(null);
    const body: Record<string, string> = { action };
    if (action === 'MARK_PROCESSING') body.providerReference = `PROV-${Date.now()}`;
    if (action === 'CONFIRM_SETTLED') body.settlementReference = `SETTLE-${Date.now()}`;
    const res = await fetch(`/api/finance-management/refunds/${id}/transition`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || `Refund ${action} failed.` });
      return;
    }
    setFeedback({ type: 'ok', text: `Refund moved to ${json.data.refund.status}.` });
    await loadAll();
  };

  const actReversal = async (id: string, action: 'APPROVE' | 'COMPLETE') => {
    setFeedback(null);
    const res = await fetch(`/api/finance-management/reversals/${id}/transition`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || `Reversal ${action} failed.` });
      return;
    }
    setFeedback({ type: 'ok', text: `Reversal moved to ${json.data.reversal.status}.` });
    await loadAll();
  };

  return (
    <section className="space-y-6">
      {feedback && (
        <div
          className={`rounded-xl p-3.5 text-xs flex items-start gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">From Date</label>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">To Date (Max 366 Days)</label>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
        </div>
        <button type="button" onClick={() => void loadAll()} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">
          Load Cashbook &amp; Report
        </button>
      </div>

      {report && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileBarChart2 size={18} className="text-blue-700" aria-hidden="true" />
            Verified Collection Report ({report.fromDate} to {report.toDate})
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-slate-500">Collected</div>
              <div className="font-bold text-slate-900 mt-0.5">{fmt(report.totalCollected)}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-slate-500">Refunded</div>
              <div className="font-bold text-amber-700 mt-0.5">{fmt(report.totalRefunded)}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-slate-500">Reversed</div>
              <div className="font-bold text-red-700 mt-0.5">{fmt(report.totalReversed)}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-slate-500">Net Collections</div>
              <div className="font-bold text-emerald-700 mt-0.5">{fmt(report.netCollections)}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-slate-500">Outstanding</div>
              <div className="font-bold text-blue-900 mt-0.5">{fmt(report.totalOutstanding)}</div>
            </div>
          </div>
        </div>
      )}

      {cashbook && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <BookOpen size={18} className="text-emerald-700" aria-hidden="true" />
              Verified Daily Cashbook
            </div>
            <div className="text-xs font-bold text-slate-700">
              Net Cash: {fmt(cashbook.netCashMovement)}
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Includes verified cash receipts, settled refunds, and completed reversals only. Excludes unverified payments and non-cash bursary credits.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Date</th>
                  <th className="py-2 pr-3 font-semibold">Reference</th>
                  <th className="py-2 pr-3 font-semibold">Type</th>
                  <th className="py-2 pr-3 font-semibold text-right">Cash In</th>
                  <th className="py-2 pr-3 font-semibold text-right">Cash Out</th>
                  <th className="py-2 font-semibold text-right">Running</th>
                </tr>
              </thead>
              <tbody>
                {cashbook.entries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-slate-500">No verified cash movements in this period.</td>
                  </tr>
                ) : (
                  cashbook.entries.slice(0, 25).map((e) => (
                    <tr key={e.id} className="border-b border-slate-100 last:border-b-0">
                      <td className="py-2 pr-3">{e.date}</td>
                      <td className="py-2 pr-3 font-mono">{e.reference}</td>
                      <td className="py-2 pr-3">{e.entryType}</td>
                      <td className="py-2 pr-3 text-right text-emerald-700">{e.cashIn > 0 ? fmt(e.cashIn) : '-'}</td>
                      <td className="py-2 pr-3 text-right text-red-700">{e.cashOut > 0 ? fmt(e.cashOut) : '-'}</td>
                      <td className="py-2 text-right font-semibold">{fmt(e.runningBalance)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <RotateCcw size={16} className="text-amber-700" aria-hidden="true" />
            Managed Refund Queue
          </div>
          {refunds.length === 0 ? (
            <p className="text-xs text-slate-500">No managed refund requests yet.</p>
          ) : (
            refunds.map((r) => (
              <div key={r.id} className="border border-slate-200 rounded-xl p-3 text-xs space-y-2">
                <div className="font-bold text-slate-900">{r.id} — {r.studentRegNo} • {fmt(r.amount)}</div>
                <div className="text-slate-600">{r.reason} • Status: <span className="font-semibold text-blue-800">{r.status}</span></div>
                <div className="flex flex-wrap gap-2">
                  {r.status === 'PENDING_REVIEW' && (
                    <button type="button" onClick={() => void actRefund(r.id, 'APPROVE')} className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold">Approve</button>
                  )}
                  {r.status === 'APPROVED' && (
                    <button type="button" onClick={() => void actRefund(r.id, 'MARK_PROCESSING')} className="px-2.5 py-1 rounded-lg bg-blue-700 text-white font-bold">Mark Processing</button>
                  )}
                  {(r.status === 'PROCESSING' || r.status === 'APPROVED') && (
                    <button type="button" onClick={() => void actRefund(r.id, 'CONFIRM_SETTLED')} className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold">Confirm Settled</button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <div className="text-sm font-bold text-slate-900">Payment Reversals (Compensating Ledger)</div>
          {reversals.length === 0 ? (
            <p className="text-xs text-slate-500">No payment reversal requests yet.</p>
          ) : (
            reversals.map((rev) => (
              <div key={rev.id} className="border border-slate-200 rounded-xl p-3 text-xs space-y-2">
                <div className="font-bold text-slate-900">{rev.id} — {rev.originalReference} • {fmt(rev.amount)}</div>
                <div className="text-slate-600">
                  {rev.reversalKind} • Provider: {rev.providerReversalStatus} • Status: <span className="font-semibold text-blue-800">{rev.status}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {rev.status === 'PENDING_APPROVAL' && (
                    <button type="button" onClick={() => void actReversal(rev.id, 'APPROVE')} className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold">Approve</button>
                  )}
                  {rev.status === 'APPROVED' && (
                    <button type="button" onClick={() => void actReversal(rev.id, 'COMPLETE')} className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold">Post Compensating Entry</button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
