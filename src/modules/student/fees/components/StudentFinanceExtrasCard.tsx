import React, { useEffect, useState } from 'react';
import { Info, ShieldCheck, Smartphone, Users } from 'lucide-react';

interface StudentFinanceSummaryPayload {
  sponsors: {
    id: string;
    sponsorName: string;
    relationship: string;
    coveragePercent: number;
    canViewInvoices: boolean;
    canViewAcademicInformation: boolean;
  }[];
  clearanceEvaluation: {
    eligible: boolean;
    recommendedStatus: string;
    note: string;
  };
  paybillInstructions: {
    configured: boolean;
    provider: string;
    shortCode: string | null;
    accountReference: string;
    amount: number;
    steps: string[];
    warning: string | null;
  };
}

export function StudentFinanceExtrasCard() {
  const [summary, setSummary] = useState<StudentFinanceSummaryPayload | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/student-finance/summary', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.success && json.data) {
          setSummary(json.data);
        }
      })
      .catch(() => {
        // Keep silent if unauthenticated or offline; main fee overview remains functional.
      });
    return () => {
      active = false;
    };
  }, []);

  if (!summary) return null;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[#092c60] dark:text-blue-300">
          <Smartphone size={16} aria-hidden="true" />
          M-Pesa Paybill Instructions
        </div>
        {summary.paybillInstructions.configured ? (
          <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1 list-decimal list-inside">
            {summary.paybillInstructions.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        ) : (
          <p className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-1.5">
            <Info size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{summary.paybillInstructions.warning}</span>
          </p>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[#092c60] dark:text-blue-300">
          <Users size={16} aria-hidden="true" />
          Authorized Sponsors
        </div>
        {summary.sponsors.length === 0 ? (
          <p className="text-xs text-slate-500">
            No third-party sponsors linked. Paying fees does not grant academic record access without explicit authorization.
          </p>
        ) : (
          <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            {summary.sponsors.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2">
                <span>
                  {s.sponsorName} ({s.relationship})
                </span>
                <span className="font-semibold">{s.coveragePercent}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[#092c60] dark:text-blue-300">
          <ShieldCheck size={16} aria-hidden="true" />
          Financial Clearance Check
        </div>
        <div className="text-xs font-bold text-slate-900 dark:text-white">
          Status: {summary.clearanceEvaluation.recommendedStatus}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {summary.clearanceEvaluation.note}
        </p>
      </div>
    </section>
  );
}
