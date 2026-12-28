import React, { useEffect, useState } from 'react';
import {
  Bell,
  CalendarClock,
  FileSpreadsheet,
  Receipt,
  ShieldCheck,
  Users,
} from 'lucide-react';
import StudentAccountStatement from './StudentAccountStatement';

type HubTab = 'statement' | 'receipts' | 'instalments' | 'sponsors' | 'clearance' | 'notifications';

interface ReceiptItem {
  id: string;
  receiptNumber: string;
  amount: number;
  paymentMethod: string;
  providerReference?: string;
  issuedAt: string;
}

interface InstalmentPlanItem {
  id: string;
  academicPeriod: string;
  totalAmount: number;
  totalPaid: number;
  remainingAmount: number;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  instalments: {
    id: string;
    instalmentNumber: number;
    description: string;
    dueDate: string;
    amountDue: number;
    amountPaid: number;
    outstandingAmount: number;
    status: string;
  }[];
}

interface SponsorItem {
  id: string;
  displayName: string;
  relationship: string;
  amountAwarded: number;
  amountReceived: number;
  remainingContribution: number;
  status: string;
}

interface ClearanceItem {
  id: string;
  clearanceType: string;
  status: string;
  outstandingAmount: number;
  reason?: string;
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  createdAt: string;
}

function money(amount: number): string {
  return `KES ${Number(amount || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`;
}

export default function StudentFinanceHub() {
  const [tab, setTab] = useState<HubTab>('statement');
  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);
  const [plans, setPlans] = useState<InstalmentPlanItem[]>([]);
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [clearances, setClearances] = useState<ClearanceItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [rRes, pRes, sRes, cRes, nRes] = await Promise.all([
          fetch('/api/student-finance/receipts', { credentials: 'include' }),
          fetch('/api/student-finance/payment-plan', { credentials: 'include' }),
          fetch('/api/student-finance/sponsors', { credentials: 'include' }),
          fetch('/api/student-finance/clearance', { credentials: 'include' }),
          fetch('/api/student-finance/notifications', { credentials: 'include' }),
        ]);
        const [rJ, pJ, sJ, cJ, nJ] = await Promise.all([
          rRes.json().catch(() => null),
          pRes.json().catch(() => null),
          sRes.json().catch(() => null),
          cRes.json().catch(() => null),
          nRes.json().catch(() => null),
        ]);
        if (!active) return;
        if (rRes.ok && rJ?.success) setReceipts(rJ.data ?? []);
        if (pRes.ok && pJ?.success) setPlans(pJ.data ?? []);
        if (sRes.ok && sJ?.success) setSponsors(sJ.data ?? []);
        if (cRes.ok && cJ?.success) setClearances(cJ.data ?? []);
        if (nRes.ok && nJ?.success) setNotifications(nJ.data ?? []);
      } catch {
        // Keep silent if unauthenticated; main StudentFeesDashboard still renders.
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const tabs: { key: HubTab; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
    { key: 'statement', label: 'Statement', icon: FileSpreadsheet },
    { key: 'receipts', label: `Receipts (${receipts.length})`, icon: Receipt },
    { key: 'instalments', label: `Instalments (${plans.length})`, icon: CalendarClock },
    { key: 'sponsors', label: `Sponsors (${sponsors.length})`, icon: Users },
    { key: 'clearance', label: 'Clearance', icon: ShieldCheck },
    { key: 'notifications', label: `Alerts (${notifications.length})`, icon: Bell },
  ];

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              tab === key
                ? 'bg-[#092c60] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'statement' && <StudentAccountStatement />}

      {tab === 'receipts' && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-[#092c60] dark:text-white">Verified Payment Receipts</h3>
          {receipts.length === 0 ? (
            <p className="text-xs text-slate-500">
              Official receipts appear here automatically once payments are verified by Finance.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {receipts.map((r) => (
                <article key={r.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                    <span className="font-mono">{r.receiptNumber}</span>
                    <span className="text-emerald-700 dark:text-emerald-400">{money(r.amount)}</span>
                  </div>
                  <div className="text-slate-500">
                    {r.paymentMethod} · Ref: {r.providerReference || '—'} · {r.issuedAt.slice(0, 10)}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'instalments' && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#092c60] dark:text-white">Approved Instalment Schedules</h3>
          {plans.length === 0 ? (
            <p className="text-xs text-slate-500">No approved instalment payment plan on record.</p>
          ) : (
            plans.map((plan) => (
              <div key={plan.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-slate-900 dark:text-white">{plan.academicPeriod}</strong>
                  <span className="font-semibold text-[#1769AA]">{plan.approvalStatus}</span>
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  Total: {money(plan.totalAmount)} · Paid: {money(plan.totalPaid)} · Remaining: {money(plan.remainingAmount)}
                </div>
                {plan.approvalStatus === 'APPROVED' && plan.instalments.length > 0 && (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-1">
                    {plan.instalments.map((inst) => (
                      <div key={inst.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {inst.instalmentNumber}. {inst.description} (Due {inst.dueDate})
                        </span>
                        <span className="font-semibold">
                          {money(inst.amountDue)} · {inst.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'sponsors' && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-[#092c60] dark:text-white">
            Authorized Parent, Sponsor &amp; Bursary Contributions
          </h3>
          <p className="text-[11px] text-slate-500">
            Private sponsor contact details and identification records are withheld for privacy.
          </p>
          {sponsors.length === 0 ? (
            <p className="text-xs text-slate-500">No third-party contributions or bursaries recorded.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="p-2.5 font-semibold">Contributor</th>
                    <th className="p-2.5 font-semibold">Type</th>
                    <th className="p-2.5 font-semibold text-right">Awarded</th>
                    <th className="p-2.5 font-semibold text-right">Received</th>
                    <th className="p-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sponsors.map((s) => (
                    <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="p-2.5 font-medium">{s.displayName}</td>
                      <td className="p-2.5">{s.relationship}</td>
                      <td className="p-2.5 text-right">{money(s.amountAwarded)}</td>
                      <td className="p-2.5 text-right text-emerald-700">{money(s.amountReceived)}</td>
                      <td className="p-2.5 font-semibold">{s.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'clearance' && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-[#092c60] dark:text-white">
            Financial Clearance Status
          </h3>
          <p className="text-[11px] text-slate-500">
            Learning materials and emergency student services are never blocked by an outstanding fee balance.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {clearances.map((c) => (
              <article key={c.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs space-y-1">
                <div className="font-bold text-slate-900 dark:text-white">
                  {c.clearanceType.replaceAll('_', ' ')}
                </div>
                <div className={c.status === 'CLEARED' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                  {c.status.replaceAll('_', ' ')}
                </div>
                {c.reason && <p className="text-slate-600 dark:text-slate-300">{c.reason}</p>}
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-[#092c60] dark:text-white">
            Finance Notifications &amp; Reminders
          </h3>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500">
              Verified payment confirmations, receipt alerts, and clearance updates will appear here.
            </p>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => (
                <article key={n.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs">
                  <div className="flex items-center justify-between gap-2 font-bold text-slate-900 dark:text-white">
                    <span>{n.title}</span>
                    <span className="text-[11px] font-normal text-slate-500">
                      {n.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
